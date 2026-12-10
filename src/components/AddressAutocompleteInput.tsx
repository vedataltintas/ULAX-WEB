import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  resolveSuggestionToAddress,
  UnifiedAddressSuggestion,
  usePlaceAutocomplete,
} from '../hooks/usePlaceAutocomplete';
import { SelectedAddress } from '../types/logistics';

interface AddressAutocompleteInputProps {
  id: string;
  label: string;
  placeholder: string;
  value: SelectedAddress | null;
  onSelect: (addr: SelectedAddress | null) => void;
  isPickingOnMap: boolean;
  onTogglePickOnMap: () => void;
  accentColor: 'blue' | 'emerald';
}

export const AddressAutocompleteInput: React.FC<AddressAutocompleteInputProps> = ({
  id,
  label,
  placeholder,
  value,
  onSelect,
  isPickingOnMap,
  onTogglePickOnMap,
  accentColor,
}) => {
  const { lang, t } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [queryText, setQueryText] = useState(value?.address ?? '');
  const [isOpen, setIsOpen] = useState(false);
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);

  useEffect(() => {
    setQueryText(value?.address ?? '');
  }, [value?.address]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const shouldSearch = isOpen && queryText.trim() !== (value?.address ?? '').trim();
  const { suggestions, isLoading, hasSearched, resetSession } = usePlaceAutocomplete(
    queryText,
    shouldSearch,
    lang
  );

  const handleSelectSuggestion = useCallback(
    async (suggestion: UnifiedAddressSuggestion) => {
      // Immediately reflect clicked address text in the input and close dropdown
      setQueryText(suggestion.fullText);
      setIsOpen(false);
      setIsFetchingDetails(true);

      try {
        const resolved = await resolveSuggestionToAddress(suggestion, lang);
        if (resolved) {
          setQueryText(resolved.address);
          resetSession();
          onSelect(resolved);
        }
      } finally {
        setIsFetchingDetails(false);
      }
    },
    [lang, onSelect, resetSession]
  );

  const dotStyle = accentColor === 'blue' ? 'text-blue-700' : 'text-emerald-700';

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-slate-700">
          {label}
        </label>
        <button
          type="button"
          onClick={onTogglePickOnMap}
          className={`inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            isPickingOnMap
              ? 'text-blue-700 underline underline-offset-4'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" />
          {isPickingOnMap ? t.clickOnMap : t.pickOnMap}
        </button>
      </div>

      <div className="relative">
        <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${dotStyle}`} />
        <input
          id={id}
          type="text"
          value={queryText}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQueryText(e.target.value);
            setIsOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full pl-9 pr-9 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 transition-colors"
        />

        {(isLoading || isFetchingDetails) && (
          <Loader2 className="w-4 h-4 animate-spin text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
        )}

        {!isLoading && !isFetchingDetails && queryText && (
          <button
            type="button"
            aria-label={t.clearAddress}
            onClick={() => {
              setQueryText('');
              onSelect(null);
              resetSession();
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {value && (
        <div className="text-[11px] font-mono tabular-nums text-slate-500">
          {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
        </div>
      )}

      {isOpen && suggestions.length > 0 && (
        <ul className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
          {suggestions.map((suggestion) => (
            <li key={suggestion.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void handleSelectSuggestion(suggestion)}
                className="w-full text-left px-3 py-2.5 hover:bg-slate-50 flex items-start gap-2.5 transition-colors"
              >
                <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    {suggestion.mainText}
                  </div>
                  {suggestion.secondaryText && (
                    <div className="text-xs text-slate-500 truncate">
                      {suggestion.secondaryText}
                    </div>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {isOpen &&
        !isLoading &&
        hasSearched &&
        queryText.trim().length >= 2 &&
        suggestions.length === 0 && (
          <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-md px-3 py-2.5 text-xs text-slate-500">
            {t.noAddressMatch}
          </div>
        )}
    </div>
  );
};
