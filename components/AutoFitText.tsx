import React from 'react';

interface AutoFitTextProps {
  text: string | number;
  minFontSizeRem?: number; // Minimum font size in rem (default 0.75rem / 12px)
  maxFontSizeRem?: number; // Maximum font size in rem (default 1.75rem / 28px)
  className?: string;
  title?: string;
}

/**
 * AutoFitText component renders single-line figures without wrapping.
 * It dynamically scales the font size down based on character length 
 * bounded between minFontSizeRem and maxFontSizeRem.
 */
export const AutoFitText: React.FC<AutoFitTextProps> = ({
  text,
  minFontSizeRem = 0.65,
  maxFontSizeRem = 1.75,
  className = '',
  title
}) => {
  const strValue = text !== undefined && text !== null ? String(text) : '0';
  const charLength = strValue.length;

  // Base threshold: up to 7 characters display at max font size.
  // Beyond 7 characters, smoothly scale down font size so 10-15+ digit numbers fit cleanly.
  let calculatedRem = maxFontSizeRem;
  if (charLength > 7) {
    const scaleFactor = Math.pow(7 / charLength, 0.68);
    calculatedRem = maxFontSizeRem * scaleFactor;
  }

  // Clamp font size strictly between min and max bounds
  const clampedRem = Math.max(minFontSizeRem, Math.min(maxFontSizeRem, calculatedRem));

  return (
    <span
      className={`font-mono font-black whitespace-nowrap overflow-visible block min-w-0 tracking-tight ${className}`}
      style={{ 
        fontSize: `${clampedRem.toFixed(3)}rem`, 
        lineHeight: 1.25 
      }}
      title={title || strValue}
    >
      {strValue}
    </span>
  );
};
