'use client';

import { useEffect } from 'react';

const COPY_LABEL = '复制';
const COPIED_LABEL = '已复制';
const FAIL_LABEL = '复制失败';

function writeClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);

  return new Promise((resolve, reject) => {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy') ? resolve() : reject(new Error('copy failed'));
    } catch (error) {
      reject(error);
    } finally {
      document.body.removeChild(area);
    }
  });
}

export function CodeCopy() {
  useEffect(() => {
    const blocks = Array.from(document.querySelectorAll<HTMLPreElement>('.prose pre')).filter(
      (pre) => !pre.parentElement?.classList.contains('code-block')
    );

    const cleanups = blocks.map((pre) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'code-block';
      pre.parentNode?.insertBefore(wrapper, pre);
      wrapper.appendChild(pre);

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'code-copy';
      button.textContent = COPY_LABEL;
      button.setAttribute('aria-label', '复制代码');

      let timer = 0;
      const onClick = () => {
        const code = pre.querySelector('code')?.textContent ?? pre.textContent ?? '';
        writeClipboard(code)
          .then(() => {
            button.textContent = COPIED_LABEL;
            button.dataset.state = 'done';
          })
          .catch(() => {
            button.textContent = FAIL_LABEL;
            button.dataset.state = 'error';
          })
          .finally(() => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
              button.textContent = COPY_LABEL;
              delete button.dataset.state;
            }, 1800);
          });
      };

      button.addEventListener('click', onClick);
      wrapper.appendChild(button);

      return () => {
        window.clearTimeout(timer);
        button.removeEventListener('click', onClick);
        button.remove();
        wrapper.parentNode?.insertBefore(pre, wrapper);
        wrapper.remove();
      };
    });

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return null;
}
