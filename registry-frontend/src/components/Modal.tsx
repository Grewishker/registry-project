import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTimes } from 'react-icons/fa';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full' | '1/4' | '1/3' | '1/2' | '2/3' | '3/4';
  position?: 'center' | 'left' | 'right' | 'top' | 'bottom';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  size = 'md',
  position = 'center',
}) => {
  const sizes = {
    'sm':   '28rem',
    'md':   '42rem',
    'lg':   '56rem',
    'xl':   '72rem',
    'full': '100vw',
    '1/4':  '25%',
    '1/3':  '33.333333%',
    '1/2':  '50%',
    '2/3':  '66.666667%',
    '3/4':  '75%',
  };

  const isPanel = position === 'left' || position === 'right' || position === 'top' || position === 'bottom' ;

  const panelPlacement = {
    center: 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-xl',
    left:   'left-0 top-0 h-full rounded-none',
    right:  'right-0 top-0 h-full rounded-none',
    top:    'left-1/2 top-0 -translate-x-1/2 rounded-none',
    bottom: 'left-1/2 bottom-0 -translate-x-1/2 rounded-none',
  };

  const panelAnimation = {
    center: {
      initial: { opacity: 0, scale: 0.96, y: 8 },
      animate: { opacity: 1, scale: 1,    y: 0 },
      exit:    { opacity: 0, scale: 0.96, y: 8 },
    },
    left: {
      initial: { x: '-100%' },
      animate: { x: 0 },
      exit:    { x: '-100%' },
    },
    right: {
      initial: { x: '100%' },
      animate: { x: 0 },
      exit:    { x: '100%' },
    },
    top: {
      initial: { y: '-100%' },
      animate: { y: 0 },
      exit:    { y: '-100%' },
    },
    bottom: {
      initial: { y: '100%' },
      animate: { y: 0 },
      exit:    { y: '100%' },
    },
  };

  const anim = panelAnimation[position];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
          />

          <motion.div
            initial={anim.initial}
            animate={anim.animate}
            exit={anim.exit}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            style={{
              width: sizes[size],
              maxWidth: size === 'full' ? '100vw' : 'calc(100vw - 2rem)',
            }}
            className={`fixed ${panelPlacement[position]} max-h-[calc(100vh-2rem)] bg-white shadow-2xl z-50 overflow-hidden border border-gray-100`}
          >
            {/* Header */}
            <div className="border-b border-gray-200 bg-linear-to-r from-[#2B2B8F]/5 to-[#2B2B8F]/10 px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <h2 id="modal-title" className="text-xl font-semibold text-gray-900 truncate">
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="text-gray-500 text-sm mt-1 truncate">
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  onClick={onClose}
                  className="ml-4 shrink-0 p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-400 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-300 focus:ring-offset-2"
                  aria-label="Close modal"
                >
                  <FaTimes className="text-lg" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className={`overflow-y-auto p-6 bg-gray-50/50 ${isPanel ? 'h-[calc(100%-73px)]' : 'max-h-[70vh]'}`}>
              {children}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
