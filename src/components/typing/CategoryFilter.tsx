"use client";

import { PHRASE_CATEGORIES } from "@/types";
import type { CategoryFilterValue } from "@/types";

interface CategoryFilterProps {
  value: CategoryFilterValue;
  onChange: (value: CategoryFilterValue) => void;
}

export function CategoryFilter({ value, onChange }: CategoryFilterProps) {
  return (
    <label className="category-filter">
      <span className="category-filter__label" aria-hidden="true">
        {value === "Todas" ? "Todas las frases" : value}
      </span>
      <select
        value={value}
        aria-label="Filtrar frases por categoría"
        title="Filtrar frases por categoría"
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
