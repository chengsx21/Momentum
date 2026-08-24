import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App navigation', () => {
  it('renders each secondary area as a header tab panel', () => {
    const html = renderToStaticMarkup(<App />);

    for (const panel of ['focus', 'calendar', 'rules', 'music', 'records', 'backup']) {
      expect(html).toContain(`id="tab-${panel}"`);
      expect(html).toContain(`id="panel-${panel}"`);
    }

    expect(html.match(/<details/g)).toHaveLength(1);
  });

  it('renders the complete daily check-in form', () => {
    const html = renderToStaticMarkup(<App />);

    for (const label of [
      '早餐',
      '午餐',
      '晚餐',
      '上午',
      '下午',
      '晚上',
      '健身',
      '打游戏',
      '上传图片',
      '日结',
    ]) {
      expect(html).toContain(label);
    }
  });

  it('exposes the command system and visible visual release', () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('COMMAND');
    expect(html).toContain('v0.5.3 / OBSERVATORY');
    expect(html).toContain('LOCAL / SYNCED');
  });
});
