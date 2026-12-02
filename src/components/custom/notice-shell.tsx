import WhatsAppFloat from './whatsapp-float';

import type { ReactNode } from 'react';

export function NoticeShell({ image, children }: { image: string; children: ReactNode }) {
  return (
    <div className='auth-root'>
      <div className='auth-row'>
        <div className='auth-hero'>
          <img src={`/images/icons/${image}.png`} alt='' aria-hidden='true' draggable={false} />
        </div>
        <div className='flex h-full w-[50%] flex-col items-center justify-center'>{children}</div>
      </div>
      <WhatsAppFloat />
    </div>
  );
}