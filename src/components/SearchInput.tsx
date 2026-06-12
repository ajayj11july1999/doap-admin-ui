import type { ReactNode } from 'react';
import { Search } from 'lucide-react';

interface SearchInputProps {
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  className?: string;
  dropdown?: ReactNode;
}

export default function SearchInput({
  label,
  placeholder,
  value,
  onChange,
  onFocus,
  className = '',
  dropdown,
}: SearchInputProps) {
  return (
    <div className={className}>
      {label && <label className="field-label">{label}</label>}
      <div className="search-input-wrapper">
        <Search size={16} className="search-input-icon" aria-hidden />
        <input
          className="input"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={onFocus}
        />
        {dropdown}
      </div>
    </div>
  );
}
