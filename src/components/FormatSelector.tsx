/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OUTPUT_FORMATS } from '../utils/formatHelpers';

interface FormatSelectorProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  id?: string;
}

export default function FormatSelector({ value, onChange, className = '', id }: FormatSelectorProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-xs font-semibold text-slate-700 dark:text-slate-300">
        Output Format
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-10 px-3 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg hover:border-emerald-500 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-colors"
      >
        {OUTPUT_FORMATS.map((f) => (
          <option key={f.value} value={f.value}>
            {f.label}
          </option>
        ))}
      </select>
    </div>
  );
}
