import { useState } from 'react';

export const FELT_TEXTURE_URL =
  '/src/assets/images/table_felt_surface_1795826436828.jpg';

export function TableBackdrop() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden bg-[#092418] pointer-events-none select-none"
      aria-hidden="true"
    >
      {!imgFailed && (
        <img
          src={FELT_TEXTURE_URL}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover scale-125 opacity-65"
        />
      )}
      <div className="absolute inset-0 felt-vignette" />
    </div>
  );
}
