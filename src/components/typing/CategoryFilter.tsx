"use client";

import { PHRASE_CATEGORIES } from "@/types";
import type { CategoryFilterValue } from "@/types";

interface CategoryFilterProps {
  value: CategoryFilterValue;
  label: string;
  onChange: (value: CategoryFilterValue) => void;
}

export function CategoryFilter({ value, label, onChange }: CategoryFilterProps) {
  return (
    <label className="category-filter" title="Filtrar frases por categoría">
      <span className="category-filter__label" aria-hidden="true">{label}</span>
      <select
        value={value}
        aria-label={`Filtrar frases por categoría. Filtro actual: ${value}`}
        onChange={(event) => onChange(event.target.value as CategoryFilterValue)}
      >
        <option value="Todas">Todas las frases</option>
        {PHRASE_CATEGORIES.map((category) => (
          <option key={category} value={category}>{category}</option>
        ))}
      </select>
    </label>
  );
}
