import { useState } from 'react';
import { Snowflake } from 'lucide-react';
import holidayCrestImg from '@/assets/images/holiday_snowglobe_crest_1798103009623.jpg';

export function DoomsdayTitleLogo({ className = '' }: { className?: string }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`inline-flex items-center gap-3.5 select-none ${className}`}
      aria-label="Doomsday Christmas New Year"
    >
      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden shrink-0 ring-1 ring-[#f6d365]/45 bg-[#081911] shadow-[0_10px_28px_rgba(0,0,0,0.65)] flex items-center justify-center">
        {!imgFailed ? (
          <img
            src={holidayCrestImg}
            alt="Christmas & New Year crest"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <Snowflake className="w-7 h-7 text-[#f6d365]" />
        )}
      </div>

      <div className="flex flex-col leading-none text-left min-w-0">
        <span
          className="text-2xl sm:text-3xl font-black tracking-[0.14em] uppercase"
          style={{
            background: 'linear-gradient(180deg, #fff8dc 0%, #f6d365 48%, #c99738 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 4px 14px rgba(0, 0, 0, 0.75))',
          }}
        >
          THE CHANGE
        </span>
        <span className="mt-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.26em] text-[#a7f3d0]">
          Christmas <span className="text-[#f6d365]">·</span> New Year
        </span>
      </div>
    </div>
  );
}
