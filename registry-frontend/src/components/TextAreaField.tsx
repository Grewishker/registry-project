import React, { useState, useRef, useEffect } from "react";
import type { IconType } from "react-icons";
import { FaCopy, FaCheck } from "react-icons/fa";

interface TextAreaFieldProps {
  label: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  rows?: number;
  maxLength?: number;
  minLength?: number;
  className?: string;
  labelClassName?: string;
  textareaClassName?: string;
  error?: string;
  success?: string;
  helpText?: string;
  icon?: IconType;
  iconPosition?: "left" | "right";
  onIconClick?: () => void;
  resizable?: boolean | "vertical" | "horizontal" | "both";
  showCharacterCount?: boolean;
  copyable?: boolean;
  showClearButton?: boolean;
  onClear?: () => void;
  autoGrow?: boolean;
  minRows?: number;
  maxRows?: number;
  labelTooltip?: string;
}

const TextAreaField: React.FC<TextAreaFieldProps> = ({
  label,
  value,
  onChange,
  placeholder = "",
  required = false,
  disabled = false,
  readOnly = false,
  rows = 3,
  maxLength,
  minLength,
  className = "",
  labelClassName = "",
  textareaClassName = "",
  error = "",
  success = "",
  helpText = "",
  icon: Icon,
  iconPosition = "left",
  onIconClick,
  resizable = "vertical",
  showCharacterCount = true,
  copyable = false,
  showClearButton = false,
  onClear,
  autoGrow = false,
  minRows = 1,
  maxRows = 10,
  labelTooltip = "",
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (autoGrow && textareaRef.current) {
      const textarea = textareaRef.current;
      textarea.style.height = "auto";
      const computedHeight = textarea.scrollHeight;
      const lineHeight = parseInt(getComputedStyle(textarea).lineHeight) || 20;
      const maxHeight = maxRows * lineHeight;
      const minHeight = minRows * lineHeight;
      let height = computedHeight;
      if (height < minHeight) height = minHeight;
      if (height > maxHeight) height = maxHeight;
      textarea.style.height = `${height}px`;
    }
  }, [value, autoGrow, minRows, maxRows]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value);
  const handleFocus = () => setIsFocused(true);
  const handleBlur = () => setIsFocused(false);
  const handleIconClick = () => {
    if (onIconClick && !disabled && !readOnly) onIconClick();
  };
  const handleClear = () => (onClear ? onClear() : onChange(""));
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text: ", err);
    }
  };

  const getResizeClass = () => {
    switch (resizable) {
      case false: return "resize-none";
      case "vertical": return "resize-y";
      case "horizontal": return "resize-x";
      case "both": return "resize";
      default: return "resize-y";
    }
  };

  const getStatusStyles = () => {
    if (error) return "border-red-300";
    if (success) return "border-green-300";
    if (isFocused) return "border-[#2B2B8F]";
    return "border-gray-300";
  };

  const getStatusText = () => {
    if (error) return <p className="mt-1 text-sm text-[#CC0000]">{error}</p>;
    if (success) return <p className="mt-1 text-sm text-green-600">{success}</p>;
    if (helpText) return <p className="mt-1 text-sm text-gray-500">{helpText}</p>;
    return null;
  };

  const characterCount = maxLength && showCharacterCount ? (
    <div className={`text-xs mt-1 ${value.length > maxLength ? 'text-[#CC0000]' : 'text-gray-500'}`}>
      {value.length} / {maxLength}
    </div>
  ) : null;

  const isOverLimit = maxLength ? value.length > maxLength : false;

  return (
    <div className={`space-y-1 ${className}`}>
      <div className="flex items-center justify-between">
        <label className={`block text-sm font-medium text-gray-700 ${labelClassName}`}>
          {label}
          {required && <span className="text-[#CC0000] ml-1">*</span>}
        </label>
        {labelTooltip && (
          <span className="text-xs text-gray-500" title={labelTooltip}>ⓘ</span>
        )}
      </div>

      <div className="relative">
        {Icon && iconPosition === "left" && (
          <div
            className={`absolute left-3 top-3.5 text-gray-400 transition-colors ${
              onIconClick && !disabled && !readOnly ? "cursor-pointer hover:text-gray-600" : ""
            }`}
            onClick={handleIconClick}
          >
            <Icon />
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          rows={autoGrow ? minRows : rows}
          maxLength={maxLength}
          minLength={minLength}
          className={`
            block w-full rounded-lg border shadow-sm
            ${getStatusStyles()}
            ${Icon && iconPosition === "left" ? "pl-10" : "pl-3"}
            ${Icon && iconPosition === "right" ? "pr-10" : "pr-3"}
            ${(showClearButton && value) ? "pr-20" : ""}
            ${copyable ? "pr-24" : ""}
            py-3
            ${disabled ? "bg-gray-50 cursor-not-allowed" : "bg-transparent"}
            ${readOnly ? "bg-gray-50" : ""}
            ${getResizeClass()}
            transition-all duration-200
            focus:ring-2 focus:ring-[#2B2B8F]/40
            ${isOverLimit ? "border-red-300" : ""}
            ${textareaClassName}
          `}
        />

        <div className="absolute right-3 top-3.5 flex items-center space-x-2">
          {showClearButton && value && !disabled && !readOnly && (
            <button type="button" onClick={handleClear} className="text-gray-400 hover:text-gray-600 transition-colors" aria-label="Clear text">×</button>
          )}
          {copyable && value && (
            <button type="button" onClick={handleCopy} className="text-gray-400 hover:text-[#2B2B8F] transition-colors" aria-label={copied ? "Copied" : "Copy to clipboard"} title="Copy to clipboard">
              {copied ? <FaCheck className="text-green-500" /> : <FaCopy />}
            </button>
          )}
          {Icon && iconPosition === "right" && (
            <div className={`text-gray-400 transition-colors ${onIconClick && !disabled && !readOnly ? "cursor-pointer hover:text-gray-600" : ""}`} onClick={handleIconClick}>
              <Icon />
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-between items-start">
        <div className="flex-1">{getStatusText()}</div>
        {characterCount}
      </div>
    </div>
  );
};

export default TextAreaField;