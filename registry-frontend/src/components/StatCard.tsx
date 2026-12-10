import React from 'react';
import { motion } from 'framer-motion';
import type { IconType } from 'react-icons';

export type StatCardColor =
  | 'blue' | 'green' | 'purple' | 'orange' | 'indigo' | 'red' | 'teal'
  | 'pink' | 'amber' | 'cyan' | 'gray' | 'uewPrimary' | 'uewAccent';

export interface StatCardProps {
  title: string;
  value: string | number;
  icon?: IconType;
  subtitle?: string;
  color?: StatCardColor;
  hoverAnimation?: boolean;
  className?: string;
  onClick?: () => void;
  padding?: 'sm' | 'md' | 'lg';
  pressed?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  color = 'blue',
  hoverAnimation = true,
  className = '',
  onClick,
  padding = 'md',
  pressed = false,
}) => {
  const colorConfig: Record<StatCardColor, { bg: string; text: string; valueText: string; iconColor: string }> = {
    gray:       { bg: 'bg-white', text: 'text-gray-500',   valueText: 'text-gray-800',   iconColor: 'text-gray-600' },
    blue:       { bg: 'bg-white', text: 'text-blue-500',   valueText: 'text-blue-800',   iconColor: 'text-blue-500' },
    green:      { bg: 'bg-white', text: 'text-green-500',  valueText: 'text-green-800',  iconColor: 'text-green-500' },
    purple:     { bg: 'bg-white', text: 'text-purple-500', valueText: 'text-purple-800', iconColor: 'text-purple-500' },
    orange:     { bg: 'bg-white', text: 'text-orange-500', valueText: 'text-orange-800', iconColor: 'text-orange-500' },
    indigo:     { bg: 'bg-white', text: 'text-indigo-500', valueText: 'text-indigo-800', iconColor: 'text-indigo-500' },
    red:        { bg: 'bg-white', text: 'text-red-500',    valueText: 'text-red-800',    iconColor: 'text-red-500' },
    teal:       { bg: 'bg-white', text: 'text-teal-500',   valueText: 'text-teal-800',   iconColor: 'text-teal-500' },
    pink:       { bg: 'bg-white', text: 'text-pink-500',   valueText: 'text-pink-800',   iconColor: 'text-pink-500' },
    amber:      { bg: 'bg-white', text: 'text-amber-500',  valueText: 'text-amber-800',  iconColor: 'text-amber-500' },
    cyan:       { bg: 'bg-white', text: 'text-cyan-500',   valueText: 'text-cyan-800',   iconColor: 'text-cyan-500' },
    uewPrimary: { bg: 'bg-white', text: 'text-[#2B2B8F]',  valueText: 'text-[#2B2B8F]',  iconColor: 'text-[#2B2B8F]' },
    uewAccent:  { bg: 'bg-white', text: 'text-[#CC0000]',  valueText: 'text-[#CC0000]',  iconColor: 'text-[#CC0000]' },
  };

  const paddingClasses = { sm: 'p-3', md: 'p-4 md:p-5', lg: 'p-5 md:p-6' };
  const colors = colorConfig[color];
  const paddingClass = paddingClasses[padding];

  const cardContent = (
    <div
      onClick={onClick}
      className={`
        ${colors.bg} rounded-md ${paddingClass} ${className}
        ${onClick ? 'cursor-pointer' : ''}
        transition-all duration-200
        ${pressed ? 'bg-gray-50' : ''}
        relative border border-gray-100
      `}
    >
      <div className="flex items-center gap-3 relative z-10">
        {Icon && <Icon className={`${colors.iconColor} text-2xl shrink-0`} />}
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <p className={`text-sm font-medium ${colors.text} truncate`}>{title}</p>
            <p className={`text-xl font-semibold ${colors.valueText} shrink-0`}>{value}</p>
          </div>
          {subtitle && <p className="text-xs text-gray-500 truncate mt-1">{subtitle}</p>}
        </div>
      </div>
    </div>
  );

  if (hoverAnimation && !onClick) {
    return (
      <motion.div whileHover={{ scale: 1.02 }} transition={{ duration: 0.2 }} className="group">
        {cardContent}
      </motion.div>
    );
  }

  return <div className="group">{cardContent}</div>;
};

export default StatCard;
