import { useEffect, useRef, useState } from 'react';
import { CalendarDaysIcon } from '@heroicons/react/24/outline';
import {
  formatDate,
  isoToDisplayDate,
  displayToIsoDate,
  isoToDisplayDateTime,
  displayToIsoDateTime,
} from '../../utils/date';

function autoMaskDateDigits(prevText, rawNext, withTime) {
  // Preserve manual deletions without forcing slashes back into the cursor
  if (rawNext.length < prevText.length) {
    return rawNext;
  }

  const digits = rawNext.replace(/\D/g, '').slice(0, withTime ? 12 : 8);
  let out = digits.slice(0, 2);
  if (digits.length > 2) out += '/' + digits.slice(2, 4);
  if (digits.length > 4) out += '/' + digits.slice(4, 8);
  if (withTime) {
    if (digits.length > 8) out += ' ' + digits.slice(8, 10);
    if (digits.length > 10) out += ':' + digits.slice(10, 12);
  }
  return out;
}

function BaseDateInput({
  mode = 'date',
  value,
  defaultValue,
  onChange,
  min,
  max,
  name,
  id,
  required = false,
  disabled = false,
  className = '',
  wrapperClassName = 'w-full',
  iconClassName = 'text-slate-400',
  placeholder,
}) {
  const isDateTime = mode === 'datetime-local';
  const isControlled = value !== undefined;
  const toDisplay = isDateTime ? isoToDisplayDateTime : isoToDisplayDate;
  const toIso = isDateTime ? displayToIsoDateTime : displayToIsoDate;

  const [internalIso, setInternalIso] = useState(() => (isControlled ? value || '' : defaultValue || ''));
  const currentIso = isControlled ? (value || '') : internalIso;

  const [text, setText] = useState(() => toDisplay(currentIso));
  const textInputRef = useRef(null);
  const nativePickerRef = useRef(null);

  useEffect(() => {
    setText((prev) => {
      const nextDisplay = toDisplay(currentIso);
      // Avoid overwriting partially typed text when currentIso still holds the prior valid date
      if (!currentIso && prev && toIso(prev) === null) return prev;
      return nextDisplay;
    });
  }, [currentIso, toDisplay, toIso]);

  useEffect(() => {
    const el = textInputRef.current;
    if (!el) return;

    const trimmed = text.trim();
    if (!trimmed) {
      el.setCustomValidity('');
      return;
    }

    const parsed = toIso(trimmed);
    if (!parsed) {
      el.setCustomValidity(
        isDateTime ? 'Enter a valid date & time (DD/MM/YYYY HH:mm).' : 'Enter a valid date (DD/MM/YYYY).'
      );
      return;
    }

    if (min && parsed < min) {
      el.setCustomValidity(`Must be on or after ${isDateTime ? isoToDisplayDateTime(min) : formatDate(min)}.`);
      return;
    }

    if (max && parsed > max) {
      el.setCustomValidity(`Must be on or before ${isDateTime ? isoToDisplayDateTime(max) : formatDate(max)}.`);
      return;
    }

    el.setCustomValidity('');
  }, [text, min, max, isDateTime, toIso]);

  const emitIsoChange = (nextIso) => {
    if (!isControlled) {
      setInternalIso(nextIso);
    }
    if (onChange) {
      onChange({ target: { value: nextIso, name: name || '' } });
    }
  };

  const handleTextChange = (e) => {
    const masked = autoMaskDateDigits(text, e.target.value, isDateTime);
    setText(masked);

    if (!masked.trim()) {
      emitIsoChange('');
      return;
    }

    const parsed = toIso(masked);
    if (parsed) {
      emitIsoChange(parsed);
    }
  };

  const handleNativeChange = (e) => {
    const nextIso = e.target.value || '';
    setText(toDisplay(nextIso));
    emitIsoChange(nextIso);
  };

  const handleBlur = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      if (currentIso) emitIsoChange('');
      return;
    }
    const parsed = toIso(trimmed);
    if (parsed) {
      setText(toDisplay(parsed));
    }
  };

  const openPicker = () => {
    if (disabled) return;
    const picker = nativePickerRef.current;
    if (picker && typeof picker.showPicker === 'function') {
      try {
        picker.showPicker();
      } catch {
        picker.focus();
      }
    }
  };

  return (
    <div className={`relative flex items-center ${wrapperClassName}`}>
      {name && <input type="hidden" name={name} value={currentIso} />}
      <input
        ref={textInputRef}
        id={id}
        type="text"
        inputMode="numeric"
        value={text}
        placeholder={placeholder || (isDateTime ? 'DD/MM/YYYY HH:mm' : 'DD/MM/YYYY')}
        maxLength={isDateTime ? 16 : 10}
        required={required}
        disabled={disabled}
        onChange={handleTextChange}
        onBlur={handleBlur}
        className={`${className} pr-8`}
      />
      {!disabled && (
        <div className="absolute right-0 inset-y-0 w-8 flex items-center justify-center">
          <CalendarDaysIcon
            className={`w-4 h-4 pointer-events-none ${iconClassName}`}
            aria-hidden="true"
          />
          <input
            ref={nativePickerRef}
            type={isDateTime ? 'datetime-local' : 'date'}
            tabIndex={-1}
            aria-label="Open calendar picker"
            value={currentIso}
            min={min}
            max={max}
            onChange={handleNativeChange}
            onClick={openPicker}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>
      )}
      {disabled && (
        <div className="absolute right-2.5 inset-y-0 flex items-center pointer-events-none">
          <CalendarDaysIcon className={`w-4 h-4 opacity-50 ${iconClassName}`} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

/** Date input that always displays and accepts DD/MM/YYYY while emitting ISO 'YYYY-MM-DD' values. */
export function DateInput(props) {
  return <BaseDateInput {...props} mode="date" />;
}

/** Date & time input that displays DD/MM/YYYY HH:mm while emitting ISO 'YYYY-MM-DDTHH:mm' values. */
export function DateTimeInput(props) {
  return <BaseDateInput {...props} mode="datetime-local" />;
}

export default DateInput;
