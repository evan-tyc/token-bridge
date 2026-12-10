-- TokenBridge Supabase Schema (MVP 精簡版：極簡 rooms 表 + 提案不可覆寫快照 + RPC 收口)
-- 使用前請於 Supabase Dashboard 開啟：
-- Authentication -> Providers -> Anonymous Sign-Ins（多人共用會議室 Wi-Fi / 同一 IP 時視需求調整頻率上限）
-- 並於 SQL Editor 一次執行以下腳本。

-- 1. 房間主表（驗證房間存在性，防止打錯房號產生平行房間；強制至少 8 碼高熵下限，對應 tb-<8碼> 與最短 <1碼代稱>-<6碼>）
create table if not exists public.rooms (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{7,31}$'),
  created_at timestamptz not null default now()
);

-- 2. 提案主表（僅允許新增與刪除；若需調整請載入舊案微調後另存新案）
create table if not exists public.theme_proposals (
  id uuid primary key default gen_random_uuid(),
  room_id text not null references public.rooms(id) on delete cascade check (room_id ~ '^[a-z0-9][a-z0-9-]{7,31}$'),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  author_nickname text not null check (char_length(btrim(author_nickname)) between 1 and 30),
  author_user_id uuid not null default auth.uid(),
  note text not null default '' check (char_length(note) <= 200),
  tokens jsonb not null check (jsonb_typeof(tokens) = 'object' and pg_column_size(tokens) <= 4096),
  votes integer not null default 0 check (votes >= 0),
  is_final boolean not null default false,
  created_at timestamptz not null default now()
);

-- 查詢排序索引
create index if not exists idx_theme_proposals_room_created
  on public.theme_proposals (room_id, is_final desc, votes desc, created_at desc);

-- 同房間最多僅允許一筆 is_final = true
create unique index if not exists uq_theme_proposals_one_final_per_room
  on public.theme_proposals (room_id)
  where is_final = true;

-- 3. 投票紀錄表（防重複灌票並支援雙向點讚／收回）
create table if not exists public.proposal_votes (
  proposal_id uuid not null references public.theme_proposals(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (proposal_id, user_id)
);

create index if not exists idx_proposal_votes_user
  on public.proposal_votes (user_id);

-- 4. 啟用 RLS 與門禁規則
-- rooms 不開放任何直接 SELECT/INSERT Policy，統一由 create_room / get_room_proposals RPC 控管
-- theme_proposals 關閉跨房全表 SELECT，僅允許作者讀取自己新建的資料；房間讀取一律走 get_room_proposals
alter table public.rooms enable row level security;
alter table public.theme_proposals enable row level security;
alter table public.proposal_votes enable row level security;

drop policy if exists "Authenticated users can read proposals" on public.theme_proposals;
drop policy if exists "Authors can read own proposals" on public.theme_proposals;
create policy "Authors can read own proposals"
  on public.theme_proposals
  for select
  to authenticated
  using (author_user_id = auth.uid());

drop policy if exists "Authors can insert own proposals" on public.theme_proposals;
create policy "Authors can insert own proposals"
  on public.theme_proposals
  for insert
  to authenticated
  with check (
    author_user_id = auth.uid()
    and votes = 0
    and is_final = false
  );

drop policy if exists "Authors can delete own proposals" on public.theme_proposals;
create policy "Authors can delete own proposals"
  on public.theme_proposals
  for delete
  to authenticated
  using (author_user_id = auth.uid());

drop policy if exists "Users can read own votes" on public.proposal_votes;
create policy "Users can read own votes"
  on public.proposal_votes
  for select
  to authenticated
  using (user_id = auth.uid());

-- 5. RPC：建立房間（重複代碼時明確拋錯供前端重抽亂數碼）
create or replace function public.create_room(p_room_id text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_room_id text := lower(btrim(coalesce(p_room_id, '')));
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if v_room_id !~ '^[a-z0-9][a-z0-9-]{7,31}$' then
    raise exception 'Invalid room id format';
  end if;

  insert into public.rooms (id)
  values (v_room_id);

  return v_room_id;
exception
  when unique_violation then
    raise exception 'Room already exists';
end;
$$;

-- 6. RPC：單次驗證房間存在性並讀取該房提案與個人投票狀態
create or replace function public.get_room_proposals(p_room_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_room_id text := lower(btrim(coalesce(p_room_id, '')));
  v_room_exists boolean;
  v_proposals jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- 查詢端採寬容格式驗證（3-32 碼），格式不符時維持回傳 room_exists: false
  if v_room_id !~ '^[a-z0-9][a-z0-9-]{2,31}$' then
    return jsonb_build_object('room_exists', false, 'proposals', '[]'::jsonb);
  end if;

  select exists (
    select 1
      from public.rooms r
     where r.id = v_room_id
  )
  into v_room_exists;

  if not v_room_exists then
    return jsonb_build_object('room_exists', false, 'proposals', '[]'::jsonb);
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', tp.id,
        'room_id', tp.room_id,
        'name', tp.name,
        'author_nickname', tp.author_nickname,
        'author_user_id', tp.author_user_id,
        'note', tp.note,
        'tokens', tp.tokens,
        'votes', tp.votes,
        'has_voted', (pv.proposal_id is not null),
        'is_final', tp.is_final,
        'created_at', tp.created_at
      )
      order by tp.is_final desc, tp.votes desc, tp.created_at desc
    ),
    '[]'::jsonb
  )
  into v_proposals
  from public.theme_proposals tp
  left join public.proposal_votes pv
    on pv.proposal_id = tp.id
   and pv.user_id = v_user_id
  where tp.room_id = v_room_id;

  return jsonb_build_object(
    'room_exists', true,
    'proposals', v_proposals
  );
end;
$$;

-- 7. RPC：雙向切換愛心投票（+1 / 收回 -1）
create or replace function public.toggle_proposal_vote(p_proposal_id uuid)
returns table (voted boolean, votes integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_current_votes integer;
  v_voted boolean;
  v_next_votes integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select tp.votes
    into v_current_votes
    from public.theme_proposals tp
   where tp.id = p_proposal_id
   for update;

  if not found then
    raise exception 'Proposal not found';
  end if;

  if exists (
    select 1
      from public.proposal_votes pv
     where pv.proposal_id = p_proposal_id
       and pv.user_id = v_user_id
  ) then
    delete from public.proposal_votes
     where proposal_id = p_proposal_id
       and user_id = v_user_id;
    v_voted := false;
    v_next_votes := greatest(v_current_votes - 1, 0);
  else
    insert into public.proposal_votes (proposal_id, user_id)
    values (p_proposal_id, v_user_id);
    v_voted := true;
    v_next_votes := v_current_votes + 1;
  end if;

  update public.theme_proposals
     set votes = v_next_votes
   where id = p_proposal_id;

  return query select v_voted, v_next_votes;
end;
$$;

-- 8. RPC：房內全員可切換／取消唯一定案
create or replace function public.set_final_proposal(
  p_room_id text,
  p_proposal_id uuid,
  p_is_final boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_room_id text := lower(btrim(coalesce(p_room_id, '')));
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- 先對所屬房間列加鎖序列化，避免同房並發設為定案撞上唯一索引
  perform 1
    from public.rooms
   where id = v_room_id
   for update;

  if not found then
    raise exception 'Room not found';
  end if;

  perform 1
    from public.theme_proposals
   where id = p_proposal_id
     and room_id = v_room_id
   for update;

  if not found then
    raise exception 'Proposal not found in this room';
  end if;

  if p_is_final then
    update public.theme_proposals
       set is_final = false
     where room_id = v_room_id
       and is_final = true
       and id <> p_proposal_id;

    update public.theme_proposals
       set is_final = true
     where id = p_proposal_id
       and room_id = v_room_id;
  else
    update public.theme_proposals
       set is_final = false
     where id = p_proposal_id
       and room_id = v_room_id;
  end if;
end;
$$;

revoke all on function public.create_room(text) from public, anon;
grant execute on function public.create_room(text) to authenticated;

revoke all on function public.get_room_proposals(text) from public, anon;
grant execute on function public.get_room_proposals(text) to authenticated;

revoke all on function public.toggle_proposal_vote(uuid) from public, anon;
grant execute on function public.toggle_proposal_vote(uuid) to authenticated;

revoke all on function public.set_final_proposal(text, uuid, boolean) from public, anon;
grant execute on function public.set_final_proposal(text, uuid, boolean) to authenticated;
