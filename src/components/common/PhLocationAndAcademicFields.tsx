"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  PH_REGIONS,
  PH_UNIVERSITIES,
  PH_DEGREE_MAJORS,
  findRegionAndProvinceByCity,
} from "@/lib/ph-options";

interface ResidencyCascadeProps {
  city: string;
  onCityChange: (val: string) => void;
  region?: string;
  province?: string;
  onRegionChange?: (val: string) => void;
  onProvinceChange?: (val: string) => void;
  allowAny?: boolean;
  compact?: boolean;
  idPrefix?: string;
}

export function PhResidencyCascade({
  city,
  onCityChange,
  region: controlledRegion,
  province: controlledProvince,
  onRegionChange,
  onProvinceChange,
  allowAny = false,
  compact = false,
  idPrefix = "residency",
}: ResidencyCascadeProps) {
  const [internalRegion, setInternalRegion] = useState("");
  const [internalProvince, setInternalProvince] = useState("");

  const region = controlledRegion !== undefined ? controlledRegion : internalRegion;
  const province = controlledProvince !== undefined ? controlledProvince : internalProvince;

  const setRegion = (val: string) => {
    if (onRegionChange) onRegionChange(val);
    else setInternalRegion(val);
  };

  const setProvince = (val: string) => {
    if (onProvinceChange) onProvinceChange(val);
    else setInternalProvince(val);
  };

  useEffect(() => {
    if (!region && !province && city && city.toLowerCase() !== "any") {
      const found = findRegionAndProvinceByCity(city);
      if (found.region) setRegion(found.region);
      if (found.province) setProvince(found.province);
    }
  }, [city]);

  const regionKeys = Object.keys(PH_REGIONS);
  const provinceKeys = region && PH_REGIONS[region] ? Object.keys(PH_REGIONS[region]) : [];
  const cityList =
    region && province && PH_REGIONS[region]?.[province] ? PH_REGIONS[region][province] : [];

  const labelClass = compact
    ? "block text-[11px] font-semibold text-[#334155] mb-1"
    : "block text-xs font-semibold text-[#0F172A] mb-1.5";
  const selectClass = compact
    ? "w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
    : "w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]";

  return (
    <div className="col-span-full w-full grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      <div>
        <label htmlFor={`${idPrefix}-region`} className={labelClass}>
          Region
        </label>
        <select
          id={`${idPrefix}-region`}
          value={region}
          onChange={(e) => {
            const nextRegion = e.target.value;
            setRegion(nextRegion);
            setProvince("");
            onCityChange(nextRegion === "ANY" ? "Any" : "");
          }}
          className={selectClass}
        >
          <option value="">{allowAny ? "Any Region (Nationwide)" : "Select Region"}</option>
          {regionKeys.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-province`} className={labelClass}>
          Province
        </label>
        <select
          id={`${idPrefix}-province`}
          value={province}
          disabled={!region || region === "ANY"}
          onChange={(e) => {
            const nextProv = e.target.value;
            setProvince(nextProv);
            onCityChange("");
          }}
          className={`${selectClass} disabled:bg-[#F8FAFC] disabled:text-[#94A3B8]`}
        >
          <option value="">{allowAny ? "Any Province" : "Select Province"}</option>
          {provinceKeys.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-city`} className={labelClass}>
          City / Municipality
        </label>
        <select
          id={`${idPrefix}-city`}
          value={city}
          disabled={!province}
          onChange={(e) => onCityChange(e.target.value)}
          className={`${selectClass} disabled:bg-[#F8FAFC] disabled:text-[#94A3B8]`}
        >
          <option value="">{allowAny ? "All Cities in Province" : "Select City / Municipality"}</option>
          {cityList.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

interface PredictiveInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: string[];
  placeholder: string;
  compact?: boolean;
}

function PredictiveAutocompleteInput({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  compact = false,
}: PredictiveInputProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return options.slice(0, 8);
    const starts: string[] = [];
    const contains: string[] = [];
    for (const item of options) {
      const lower = item.toLowerCase();
      if (lower.startsWith(q)) starts.push(item);
      else if (lower.includes(q)) contains.push(item);
    }
    return [...starts, ...contains].slice(0, 8);
  }, [value, options]);

  const labelClass = compact
    ? "block text-[11px] font-semibold text-[#334155] mb-1"
    : "block text-xs font-semibold text-[#0F172A] mb-1.5";
  const inputClass = compact
    ? "w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A4DA2]"
    : "w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A4DA2]";

  return (
    <div ref={wrapperRef} className="relative">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        value={value}
        onFocus={() => {
          setOpen(true);
          setActiveIndex(0);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onKeyDown={(e) => {
          if (!open || suggestions.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((prev) => (prev + 1) % suggestions.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
          } else if (e.key === "Enter" && suggestions[activeIndex]) {
            e.preventDefault();
            onChange(suggestions[activeIndex]);
            setOpen(false);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        className={inputClass}
      />

      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 mt-1 z-40 max-h-56 overflow-y-auto bg-white border border-[#CBD5E1] rounded-xl shadow-lg py-1"
          data-lenis-prevent
        >
          {suggestions.map((item, idx) => (
            <li key={item} role="option" aria-selected={idx === activeIndex}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(item);
                  setOpen(false);
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`w-full text-left px-3.5 py-2 text-xs sm:text-sm cursor-pointer transition-colors ${
                  idx === activeIndex
                    ? "bg-[#EFF6FF] text-[#0A4DA2] font-semibold"
                    : "text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                {item}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface AcademicSelectProps {
  program: string;
  onProgramChange: (val: string) => void;
  university: string;
  onUniversityChange: (val: string) => void;
  allowAny?: boolean;
  compact?: boolean;
  idPrefix?: string;
}

export function PhAcademicFields({
  program,
  onProgramChange,
  university,
  onUniversityChange,
  allowAny = false,
  compact = false,
  idPrefix = "acad",
}: AcademicSelectProps) {
  return (
    <div className="col-span-full w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
      <PredictiveAutocompleteInput
        id={`${idPrefix}-program`}
        label={allowAny ? "Target Degree Major" : "Degree Major / Program"}
        value={program}
        onChange={onProgramChange}
        options={PH_DEGREE_MAJORS}
        placeholder={allowAny ? "Type a major or leave blank for any" : "Start typing e.g. BS Computer Engineering"}
        compact={compact}
      />

      <PredictiveAutocompleteInput
        id={`${idPrefix}-uni`}
        label={allowAny ? "Target University / School" : "School / University"}
        value={university}
        onChange={onUniversityChange}
        options={PH_UNIVERSITIES}
        placeholder={allowAny ? "Type a university or leave blank for any" : "Start typing e.g. Batangas State University"}
        compact={compact}
      />
    </div>
  );
}
