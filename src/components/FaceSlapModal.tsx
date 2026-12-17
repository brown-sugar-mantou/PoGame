import React from 'react';
import { Flame } from 'lucide-react';
import type { StoryEventDef } from '../game/types';
import { PixelPortrait } from './PixelAsset';

interface FaceSlapModalProps {
  event: StoryEventDef;
  onChoose: (choiceId: string) => void;
}

export const FaceSlapModal: React.FC<FaceSlapModalProps> = ({ event, onChoose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 bg-black/80 backdrop-blur-[2px]">
      <div className="w-full max-w-2xl pixel-panel-red p-5">
        <div className="flex items-center gap-2 text-rose-300 text-xs font-bold tracking-wider">
          <Flame className="w-4 h-4 text-rose-400" />
          <span>{event.title}</span>
        </div>

        <div className="mt-3 flex flex-col sm:flex-row gap-4 items-start">
          <PixelPortrait
            assetKey={event.portraitKey}
            alt={event.speaker}
            size={96}
            className="border-rose-400"
          />
          <div className="flex-1 min-w-0">
            <div className="text-base font-bold text-amber-300">{event.speaker}</div>
            <p className="mt-1.5 text-sm text-white leading-relaxed bg-black/50 p-3 border border-rose-500/40">
              {event.dialogue}
            </p>
            <div className="mt-2.5 flex items-start gap-2.5 bg-cyan-950/55 border border-cyan-400/50 p-2.5 text-xs text-cyan-200">
              <PixelPortrait
                assetKey="portrait_system_ai"
                alt="系統核心"
                size={42}
                className="border-cyan-400"
              />
              <div>
                <span className="font-bold text-cyan-300">【諸天系統吐槽】</span>
                {event.systemComment}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {event.choices.map((c) => {
            const btnStyle =
              c.style === 'red'
                ? 'pixel-btn-red text-rose-100'
                : c.style === 'gold'
                ? 'pixel-btn-gold text-amber-100'
                : 'text-cyan-100';
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onChoose(c.id)}
                className={`pixel-btn ${btnStyle} p-3 text-left cursor-pointer`}
              >
                <div className="text-sm font-bold">{c.label}</div>
                <div className="text-[11px] opacity-85 mt-1 leading-snug">{c.hint}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
