/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

interface QualitySliderProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  id?: string;
}

export default function QualitySlider({ value, onChange, disabled = false, id }: QualitySliderProps) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      <div className="flex justify-between items-center">
        <label htmlFor={id} className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Quality Control
        </label>
        <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
          disabled
            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
            : value < 50
              ? 'bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400'
              : 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
        }`}>
          {disabled ? 'Lossless' : `${value}%`}
        </span>
      </div>
      
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="range"
          min="1"
          max="100"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          className={`flex-1 h-2 rounded-lg appearance-none cursor-pointer focus:outline-none transition-opacity ${
            disabled
              ? 'bg-slate-200 dark:bg-slate-800 opacity-60 cursor-not-allowed'
              : 'bg-slate-200 dark:bg-slate-700 accent-emerald-500 hover:accent-emerald-600'
          }`}
        />
      </div>

      <span className="text-2xs text-slate-400 dark:text-slate-500 leading-tight">
        {disabled
          ? 'Lossless compression guarantees 100% pixel fidelity.'
          : value < 60
            ? 'Lower size, visible artifact warnings may arise.'
            : value > 90
              ? 'Stunning visual details, but file sizes will be high.'
              : 'Optimum compromise of speed, size, and crispness.'}
      </span>
    </div>
  );
}
