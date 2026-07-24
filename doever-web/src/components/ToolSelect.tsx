import { useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import type { ToolSelectOption } from "@/types";
import "./ToolSelect.css";

function placeMenu(button: HTMLElement, menu: HTMLElement) {
  const rect = button.getBoundingClientRect();
  const viewport = window.visualViewport;
  const top = (viewport?.offsetTop ?? 0) + 8;
  const left = (viewport?.offsetLeft ?? 0) + 8;
  const width = (viewport?.width ?? innerWidth) - 16;
  const height = (viewport?.height ?? innerHeight) - 16;
  menu.style.maxWidth = width + "px";
  menu.style.minWidth = Math.min(width, Math.max(168, rect.width)) + "px";
  const above = rect.top - top - 6;
  const below = top + height - rect.bottom - 6;
  const up =
    above > below &&
    below < (menu.querySelector("input") ? 360 : menu.offsetHeight);
  menu.style.maxHeight =
    Math.min(height, 360, Math.max(148, up ? above : below)) + "px";
  const y = up ? rect.top - 6 - menu.offsetHeight : rect.bottom + 6;
  menu.style.top =
    Math.max(top, Math.min(y, top + height - menu.offsetHeight)) + "px";
  menu.style.left =
    Math.max(left, Math.min(rect.left, left + width - menu.offsetWidth)) + "px";
}

export default function ToolSelect({
  label,
  value,
  options,
  onChange,
  disabled,
  searchPlaceholder,
}: {
  label: string;
  value: string;
  options: readonly ToolSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  searchPlaceholder?: string;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const selected = options.findIndex((item) => item.value === value);
  const current = options[selected];
  const unavailable = disabled || !options.length;
  const open = expanded && !unavailable;
  const term = query.trim().toLowerCase();
  const items = term
    ? options.filter((item) =>
        [item.label, item.description].some((text) =>
          text?.toLowerCase().includes(term),
        ),
      )
    : options;
  const active = Math.min(cursor, items.length - 1);
  const activeId = active >= 0 ? id + "-" + active : undefined;

  function show() {
    setQuery("");
    setCursor(Math.max(0, selected));
    setExpanded(true);
  }

  function close(item?: ToolSelectOption) {
    setExpanded(false);
    trigger.current?.focus({ preventScroll: true });
    if (item && item.value !== value) onChange(item.value);
  }

  useLayoutEffect(() => {
    if (!open) return;
    const panel = menu.current!;
    const button = trigger.current!;
    // 在顶层显示，同时保留工具页提供的主题变量。
    if (panel.showPopover) {
      panel.popover = "manual";
      panel.showPopover();
    }
    function position(event?: Event) {
      if (event?.target === list.current) return;
      placeMenu(button, panel);
    }
    function dismiss(event: Event) {
      if (
        event.target instanceof Node &&
        !button.contains(event.target) &&
        !panel.contains(event.target)
      ) {
        setExpanded(false);
      }
    }
    (search.current ?? list.current)?.focus({ preventScroll: true });
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("focusin", dismiss);
    return () => {
      panel.hidePopover?.();
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    placeMenu(trigger.current!, menu.current!);
    list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active, items.length, query]);

  return (
    <div className="tool-select">
      <button
        type="button"
        ref={trigger}
        disabled={unavailable}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-haspopup="listbox"
        aria-label={[label, current?.label, current?.description]
          .filter(Boolean)
          .join(" ")}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show();
          }
        }}
      >
        {current?.swatch && (
          <span
            className="tool-swatch"
            style={{ backgroundColor: current.swatch }}
          />
        )}
        <span className="tool-choice">{current?.label ?? label}</span>
        {searchPlaceholder && current?.description && (
          <span className="tool-detail">{current.description}</span>
        )}
        <Icon name="down" />
      </button>
      {open && (
        <div
          className="tool-menu"
          ref={menu}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            switch (e.key) {
              case "ArrowDown":
                setCursor(Math.min(items.length - 1, active + 1));
                break;
              case "ArrowUp":
                setCursor(Math.max(0, active - 1));
                break;
              case "Home":
                if (searchPlaceholder) return;
                setCursor(0);
                break;
              case "End":
                if (searchPlaceholder) return;
                setCursor(items.length - 1);
                break;
              case " ":
                if (searchPlaceholder) return;
                if (items[active]) close(items[active]);
                break;
              case "Enter":
                if (items[active]) close(items[active]);
                break;
              case "Escape":
                close();
                break;
              case "Tab":
                close();
                return;
              default:
                return;
            }
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          {searchPlaceholder && (
            <input
              ref={search}
              role="combobox"
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              autoComplete="off"
              aria-expanded="true"
              aria-autocomplete="list"
              aria-activedescendant={activeId}
              aria-controls={id}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCursor(0);
              }}
            />
          )}
          <div
            id={id}
            ref={list}
            role="listbox"
            tabIndex={searchPlaceholder ? undefined : -1}
            aria-label={label}
            aria-activedescendant={searchPlaceholder ? undefined : activeId}
          >
            {items.map((item, i) => (
              <div
                key={item.value}
                id={id + "-" + i}
                role="option"
                aria-selected={item.value === value}
                data-active={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => close(item)}
              >
                {item.swatch && (
                  <span
                    className="tool-swatch"
                    style={{ backgroundColor: item.swatch }}
                  />
                )}
                <span>{item.label}</span>
                {item.description && (
                  <span className="tool-detail">{item.description}</span>
                )}
                {item.value === value && <Icon name="check" />}
              </div>
            ))}
          </div>
          {!items.length && <div role="status">没有匹配项，试试其他关键词</div>}
        </div>
      )}
    </div>
  );
}
