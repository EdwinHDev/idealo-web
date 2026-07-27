"use client"

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  KeyboardEvent,
} from "react"
import { api } from "@/lib/api"
import { HugeiconsIcon } from "@hugeicons/react"
import { Search01Icon, ArrowDown01Icon, Cancel01Icon } from "@hugeicons/core-free-icons"

export interface SearchableSelectProps {
  /** Backend endpoint to query, e.g. "/raw-materials" */
  fetchUrl: string
  /** Query param name for search term (default: "search") */
  searchParam?: string
  /** Field name of the value to use as the option key/value (default: "id") */
  valueKey?: string
  /** Field name to display as the option label (default: "name") */
  labelKey?: string
  /** Placeholder text for the input */
  placeholder?: string
  /** Currently selected value (controlled) */
  value?: string
  /** Callback when an item is selected */
  onChange?: (value: string, item: Record<string, any>) => void
  /** Pre-selected value ID for edit mode (avoids extra fetch) */
  initialValue?: string
  /** Pre-selected label for edit mode */
  initialLabel?: string
  /** Disable the component */
  disabled?: boolean
  /** Additional fixed query params appended to every request */
  extraParams?: Record<string, string>
  /** CSS class applied to the root wrapper */
  className?: string
  /** Whether the field has a validation error */
  hasError?: boolean
  /** Extra label to show after the main label (e.g. stock info) */
  renderOption?: (item: Record<string, any>) => React.ReactNode
}

const DROPDOWN_LIMIT = 20

export function SearchableSelect({
  fetchUrl,
  searchParam = "search",
  valueKey = "id",
  labelKey = "name",
  placeholder = "Buscar...",
  value,
  onChange,
  initialValue,
  initialLabel,
  disabled = false,
  extraParams = {},
  className = "",
  hasError = false,
  renderOption,
}: SearchableSelectProps) {
  const [inputValue, setInputValue] = useState<string>("")
  const [options, setOptions] = useState<Record<string, any>[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [focusedIndex, setFocusedIndex] = useState(-1)
  const [selectedItem, setSelectedItem] = useState<Record<string, any> | null>(null)

  // Infinite Scroll Pagination States
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)

  const wrapperRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isInitialized = useRef(false)

  // Initialize with initialValue/initialLabel (edit mode) — runs once
  useEffect(() => {
    if (isInitialized.current) return
    if (initialValue && initialLabel) {
      isInitialized.current = true
      setSelectedItem({ [valueKey]: initialValue, [labelKey]: initialLabel })
      setInputValue(initialLabel)
    }
  }, [initialValue, initialLabel, valueKey, labelKey])

  // When controlled value changes externally to empty, reset
  useEffect(() => {
    if (value === "" || value === undefined) {
      if (!initialValue) {
        setSelectedItem(null)
        setInputValue("")
      }
    }
  }, [value, initialValue])

  // Fetch items from API (Page 1)
  const fetchOptions = useCallback(
    async (searchTerm: string) => {
      setIsLoading(true)
      setPage(1)
      setHasMore(true)
      try {
        const params: Record<string, string> = {
          page: "1",
          limit: String(DROPDOWN_LIMIT),
          ...extraParams,
        }
        if (searchTerm) {
          params[searchParam] = searchTerm
        }
        const res = await api.get(fetchUrl, { params })
        // Support both plain array and paginated envelope { data, meta }
        const items: Record<string, any>[] = Array.isArray(res.data)
          ? res.data
          : res.data?.data ?? []
        
        const totalPages = res.data?.meta?.totalPages ?? 1
        setOptions(items)
        setHasMore(1 < totalPages)
      } catch {
        setOptions([])
        setHasMore(false)
      } finally {
        setIsLoading(false)
      }
    },
    [fetchUrl, searchParam, extraParams],
  )

  // Load next page of options for infinite scrolling
  const loadNextPage = async () => {
    if (!hasMore || isLoading || isLoadingMore) return
    setIsLoadingMore(true)
    const nextPage = page + 1
    try {
      const params: Record<string, string> = {
        page: String(nextPage),
        limit: String(DROPDOWN_LIMIT),
        ...extraParams,
      }
      if (inputValue) {
        params[searchParam] = inputValue
      }
      const res = await api.get(fetchUrl, { params })
      const items: Record<string, any>[] = Array.isArray(res.data)
        ? res.data
        : res.data?.data ?? []
      
      const totalPages = res.data?.meta?.totalPages ?? 1
      
      setOptions((prev) => [...prev, ...items])
      setPage(nextPage)
      setHasMore(nextPage < totalPages)
    } catch (err) {
      console.log("Error loading next page for searchable select:", err)
    } finally {
      setIsLoadingMore(false)
    }
  }

  // Open dropdown and preload on focus
  const handleOpen = () => {
    if (disabled) return
    setIsOpen(true)
    setFocusedIndex(-1)
    // Only fetch if no options loaded yet or input is empty
    if (options.length === 0 || !inputValue) {
      fetchOptions("")
    }
  }

  // Handle input typing with debounce
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value
    setInputValue(term)
    setFocusedIndex(-1)

    // If user clears the input, clear selection
    if (term === "") {
      setSelectedItem(null)
      onChange?.("", {})
    }

    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      fetchOptions(term)
    }, 300)
  }

  // Select an option
  const handleSelect = (item: Record<string, any>) => {
    const label = String(item[labelKey] ?? "")
    setSelectedItem(item)
    setInputValue(label)
    setIsOpen(false)
    setFocusedIndex(-1)
    onChange?.(String(item[valueKey] ?? ""), item)
  }

  // Clear selection
  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    setSelectedItem(null)
    setInputValue("")
    setOptions([])
    onChange?.("", {})
    inputRef.current?.focus()
  }

  // Keyboard navigation
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        handleOpen()
      }
      return
    }

    if (e.key === "ArrowDown") {
      e.preventDefault()
      setFocusedIndex((prev) => Math.min(prev + 1, options.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setFocusedIndex((prev) => Math.max(prev - 1, 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (focusedIndex >= 0 && options[focusedIndex]) {
        handleSelect(options[focusedIndex])
      }
    } else if (e.key === "Escape") {
      e.preventDefault()
      setIsOpen(false)
      setFocusedIndex(-1)
      // Restore label of current selection
      if (selectedItem) {
        setInputValue(String(selectedItem[labelKey] ?? ""))
      }
    }
  }

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false)
        setFocusedIndex(-1)
        // Restore label if there's a selected item
        if (selectedItem) {
          setInputValue(String(selectedItem[labelKey] ?? ""))
        } else {
          setInputValue("")
        }
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [selectedItem, labelKey])

  const isSelected = !!selectedItem

  return (
    <div
      ref={wrapperRef}
      className={`searchable-select-wrapper ${className} ${hasError ? "has-error" : ""}`}
      style={{ position: "relative" }}
    >
      <div
        className={`searchable-select-input-row ${isSelected ? "has-value" : ""} ${disabled ? "is-disabled" : ""}`}
        onClick={() => !disabled && inputRef.current?.focus()}
      >
        <span className="searchable-select-icon-left">
          <HugeiconsIcon icon={Search01Icon} size={14} />
        </span>
        <input
          ref={inputRef}
          type="text"
          className="searchable-select-input"
          placeholder={placeholder}
          value={inputValue}
          onChange={handleInputChange}
          onFocus={handleOpen}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          autoComplete="off"
        />
        {isSelected && !disabled && (
          <button
            type="button"
            className="searchable-select-clear"
            onClick={handleClear}
            tabIndex={-1}
            title="Limpiar selección"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={12} />
          </button>
        )}
        <span className="searchable-select-chevron">
          <HugeiconsIcon icon={ArrowDown01Icon} size={14} />
        </span>
      </div>

      {isOpen && (
        <div
          className="searchable-select-dropdown"
          role="listbox"
          onScroll={(e) => {
            const target = e.currentTarget
            const isNearBottom = target.scrollHeight - target.scrollTop <= target.clientHeight + 10
            if (isNearBottom && hasMore && !isLoadingMore && !isLoading) {
              loadNextPage()
            }
          }}
        >
          {isLoading && options.length === 0 && (
            <div className="searchable-select-loading">Cargando...</div>
          )}
          {!isLoading && options.length === 0 && (
            <div className="searchable-select-empty">
              {inputValue ? `Sin resultados para "${inputValue}"` : "Sin opciones disponibles"}
            </div>
          )}
          {options.map((item, index) => (
            <div
              key={`${String(item[valueKey])}-${index}`}
              role="option"
              aria-selected={String(item[valueKey]) === String(selectedItem?.[valueKey] ?? "")}
              className={`searchable-select-option ${index === focusedIndex ? "is-focused" : ""} ${String(item[valueKey]) === String(selectedItem?.[valueKey] ?? "") ? "is-selected" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault() // Prevent input blur before click registers
                handleSelect(item)
              }}
              onMouseEnter={() => setFocusedIndex(index)}
            >
              {renderOption ? renderOption(item) : String(item[labelKey] ?? "")}
            </div>
          ))}
          {isLoadingMore && (
            <div className="searchable-select-loading-more text-center py-2 text-xs text-muted-foreground border-t border-border/20 bg-muted/10 font-medium">
              Cargando más resultados...
            </div>
          )}
        </div>
      )}
    </div>
  )
}
