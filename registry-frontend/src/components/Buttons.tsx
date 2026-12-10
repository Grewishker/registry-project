import React from 'react';
import { motion } from 'framer-motion';
import type { IconType } from 'react-icons';

interface ButtonProps {
  children?: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  variant?: 'primary' | 'secondary' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: IconType;
  className?: string;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  onClick,
  type = 'button',
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon: Icon,
  className = '',
}) => {
  const iconOnly = !children && !loading;

  const baseStyles = 'flex items-center justify-center gap-2 font-medium rounded-lg transition-colors';

  const variants = {
    primary:   iconOnly ? 'text-[#2B2B8F] hover:text-[#2B2B8F]/70'  : 'bg-[#2B2B8F] text-white hover:bg-[#2B2B8F]/90 shadow-sm',
    secondary: iconOnly ? 'text-gray-600 hover:text-gray-400'         : 'bg-gray-600 text-white hover:bg-gray-700',
    danger:    iconOnly ? 'text-[#CC0000] hover:text-[#CC0000]/70'    : 'bg-[#CC0000] text-white hover:bg-[#CC0000]/90 shadow-sm',
    outline:   iconOnly ? 'text-gray-700 hover:text-gray-500'         : 'border border-gray-300 text-gray-700 hover:bg-gray-50',
  };

  const sizes = {
    sm: iconOnly ? 'p-0 text-sm'   : 'px-3 py-2 text-sm',
    md: iconOnly ? 'p-0 text-base' : 'px-4 py-2.5 text-sm',
    lg: iconOnly ? 'p-0 text-lg'   : 'px-6 py-3 text-base',
  };

  return (
    <motion.button
      whileHover={{ scale: disabled ? 1 : 1.02 }}
      whileTap={{ scale: disabled ? 1 : 0.98 }}
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${
        disabled ? 'opacity-50 cursor-not-allowed' : ''
      } ${className}`}
    >
      {loading && (
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      )}
      {Icon && <Icon />}
      {children}
    </motion.button>
  );
};

export const PrimaryButton: React.FC<Omit<ButtonProps, 'variant'>> = (props) => (
  <Button variant="primary" {...props} />
);

export const SecondaryButton: React.FC<Omit<ButtonProps, 'variant'>> = (props) => (
  <Button variant="secondary" {...props} />
);

export const DangerButton: React.FC<Omit<ButtonProps, 'variant'>> = (props) => (
  <Button variant="danger" {...props} />
);

export const OutlineButton: React.FC<Omit<ButtonProps, 'variant'>> = (props) => (
  <Button variant="outline" {...props} />
);
