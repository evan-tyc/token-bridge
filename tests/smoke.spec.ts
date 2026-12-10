import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import App from '@/App.vue';

describe('App', () => {
  it('renders workspace title', () => {
    const wrapper = mount(App);
    expect(wrapper.text()).toContain('TokenBridge 設計對齊工作台');
  });
});
