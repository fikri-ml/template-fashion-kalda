import { useEffect, useRef } from 'react';

const DEFAULT_LENGTH = 6;

export default function OtpCodeInput({
    value = '',
    onChange,
    disabled = false,
    length = DEFAULT_LENGTH,
    autoFocus = true,
}) {
    const inputsRef = useRef([]);

    useEffect(() => {
        if (!autoFocus) {
            return;
        }

        const focusIndex = Math.min(value.length, length - 1);
        inputsRef.current[focusIndex]?.focus();
        // Focus only when the step mounts.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [autoFocus]);

    const focusInput = (index) => {
        const target = inputsRef.current[Math.max(0, Math.min(index, length - 1))];
        target?.focus();
        target?.select();
    };

    const handleChange = (index, rawValue) => {
        const digit = rawValue.replace(/\D/g, '').slice(-1);

        if (digit === '') {
            return;
        }

        const targetIndex = Math.min(index, value.length);
        const digits = value.split('');
        digits[targetIndex] = digit;

        onChange(digits.join('').slice(0, length));
        focusInput(targetIndex + 1);
    };

    const handleKeyDown = (index, event) => {
        if (event.key === 'Backspace') {
            event.preventDefault();

            if (index < value.length) {
                onChange(value.slice(0, index) + value.slice(index + 1));
                focusInput(index);
            } else if (index > 0) {
                onChange(value.slice(0, index - 1));
                focusInput(index - 1);
            }

            return;
        }

        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            focusInput(index - 1);
        }

        if (event.key === 'ArrowRight') {
            event.preventDefault();
            focusInput(index + 1);
        }
    };

    const handlePaste = (event) => {
        event.preventDefault();

        const digits = event.clipboardData
            .getData('text')
            .replace(/\D/g, '')
            .slice(0, length);

        if (digits === '') {
            return;
        }

        onChange(digits);
        focusInput(digits.length - 1);
    };

    return (
        <div className="flex items-center justify-between gap-2" onPaste={handlePaste}>
            {Array.from({ length }, (_, index) => (
                <input
                    key={index}
                    ref={(element) => {
                        inputsRef.current[index] = element;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    maxLength={1}
                    disabled={disabled}
                    value={value[index] ?? ''}
                    onChange={(event) => handleChange(index, event.target.value)}
                    onKeyDown={(event) => handleKeyDown(index, event)}
                    onFocus={(event) => event.target.select()}
                    aria-label={`Digit OTP ${index + 1}`}
                    className="h-12 w-full min-w-0 max-w-[52px] rounded-xl border border-[#D4D1C9] bg-[#FFFFFF] text-center font-mono text-lg font-semibold text-[#111111] transition-colors focus:border-[#111111] focus:outline-none disabled:opacity-50"
                />
            ))}
        </div>
    );
}
