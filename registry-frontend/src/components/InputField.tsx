import React from 'react';
import type { IconType } from 'react-icons';
import { FaInfoCircle } from 'react-icons/fa';

interface InputFieldProps {
  label: React.ReactNode;
  value: string | number;
  onChange: (value: string) => void;
  type?: 'text' | 'email' | 'password' | 'tel' | 'textarea' | 'number' | 'decimal' | 'date';
  placeholder?: string;
  icon?: IconType;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  rows?: number;
  step?: string | number;
  min?: string | number;
  max?: string | number;
  tooltip?: string;
  /** Past values to offer as a type-ahead (native datalist) — the field
   *  still accepts free text, this is a convenience, not a restriction. */
  suggestions?: string[];
}

export const InputField: React.FC<InputFieldProps> = ({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  icon: Icon,
  required = false,
  disabled = false,
  className = '',
  rows = 4,
  step,
  min,
  max,
  tooltip,
  suggestions,
}) => {
  const inputType = type === 'decimal' ? 'number' : type;
  const finalStep = type === 'decimal' ? step ?? 'any' : step;
  const isTextarea = type === 'textarea';
  const hasValue = value !== '' && value !== null && value !== undefined;

  // React Hooks must run unconditionally, every render, in the same
  // order — so this is called up front regardless of whether it ends up
  // being used, rather than inside the ternary below.
  const generatedId = React.useId();

  // Derive a stable datalist id from the label.
  // If the label is a plain string we slugify it; if it's JSX (e.g. a
  // <FieldLabel> with a hint tooltip) we fall back to the id above so
  // the datalist still works without violating the Rules of Hooks.
  const datalistId =
    suggestions && suggestions.length > 0
      ? `suggestions-${
          typeof label === 'string'
            ? label.toLowerCase().replace(/\s+/g, '-')
            : generatedId
        }`
      : undefined;

  return (
    <div className={`mb-6 ${className}`}>
      <div className="relative">
        {Icon && !isTextarea && (
          <Icon className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-lg z-10" />
        )}

        {isTextarea ? (
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder=" "
            required={required}
            disabled={disabled}
            rows={rows}
            className={`peer w-full border border-gray-300 rounded-lg px-4 pt-6 pb-2 transition-all resize-none focus:border-[#2B2B8F] focus:ring-1 focus:ring-[#2B2B8F] ${
              disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'
            }`}
          />
        ) : (
          <input
            type={inputType}
            step={finalStep}
            min={min}
            max={max}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder=" "
            required={required}
            disabled={disabled}
            list={datalistId}
            className={`peer w-full border border-gray-300 rounded-lg px-4 pt-6 pb-2 transition-all focus:border-[#2B2B8F] focus:ring-1 focus:ring-[#2B2B8F] ${
              Icon ? 'pl-11' : 'pl-4'
            } ${disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-transparent'}`}
          />
        )}

        {datalistId && (
          <datalist id={datalistId}>
            {suggestions!.map((s) => <option key={s} value={s} />)}
          </datalist>
        )}

        <label
          className={`absolute left-4 transition-all duration-200 pointer-events-none
            ${Icon && !isTextarea ? 'left-11' : 'left-4'}
            peer-focus:text-xs peer-focus:top-2 peer-focus:text-[#2B2B8F]
            ${hasValue ? 'text-xs top-2 text-gray-600' : 'text-base top-1/2 -translate-y-1/2 text-gray-500'}
            ${isTextarea ? 'peer-focus:top-2' : ''}
          `}
        >
          {label}
          {required && <span className="text-[#CC0000] ml-1">*</span>}
        </label>

        {tooltip && (
          <div className="absolute right-4 top-1/2 -translate-y-1/2 group">
            <FaInfoCircle className="text-gray-400 hover:text-gray-600 cursor-help" />
            <div className="absolute right-0 top-full mt-2 w-64 bg-gray-800 text-white text-sm rounded-lg px-3 py-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-20 shadow-lg">
              {tooltip}
              <div className="absolute -top-1 right-4 w-2 h-2 bg-gray-800 transform rotate-45"></div>
            </div>
          </div>
        )}
      </div>

      {placeholder && (
        <p className="mt-1 text-xs text-gray-500 ml-1">{placeholder}</p>
      )}
    </div>
  );
};