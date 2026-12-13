"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

const TICKS_KEY = "studio:ticks:v1";

function loadTicks(): Set<string> {
  try {
    const raw = window.localStorage.getItem(TICKS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : []);
  } catch {
    return new Set();
  }
}

function saveTicks(ticks: ReadonlySet<string>): void {
  try {
    window.localStorage.setItem(TICKS_KEY, JSON.stringify([...ticks]));
  } catch {
    // Storage blocked: ticks last for this visit only.
  }
}

/** Sets each checklist's meter to its ticked share; a full list gets data-complete for its one-off pop. */
function updateMeters(): void {
  for (const meter of document.querySelectorAll<HTMLElement>("[data-studio-meter]")) {
    const inputs = meter.closest("[data-studio-part]")?.querySelectorAll<HTMLInputElement>("input[data-studio-step]") ?? [];
    const total = inputs.length;
    const done = Array.from(inputs).filter((input) => input.checked).length;
    meter.style.setProperty("--done", total ? String(done / total) : "0");
    meter.setAttribute("aria-valuenow", String(done));
    meter.toggleAttribute("data-complete", total > 0 && done === total);
    const count = meter.querySelector("[data-studio-done]");
    if (count) count.textContent = String(done);
  }
}

/** Restores and saves checklist ticks in this browser; the checkboxes themselves are plain HTML. */
export default function StudioChecklistTicks() {
  useEffect(() => {
    const ticks = loadTicks();
    for (const input of document.querySelectorAll<HTMLInputElement>("input[data-studio-step]")) {
      input.checked = ticks.has(input.dataset["studioStep"] ?? "");
    }
    updateMeters();
    const onChange = (event: Event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || !input.dataset["studioStep"]) return;
      const key = input.dataset["studioStep"];
      if (input.checked) ticks.add(key);
      else ticks.delete(key);
      saveTicks(ticks);
      updateMeters();
      const [checklistId = "", sectionId = "", stepId = ""] = key.split("/");
      track("studio_checklist_item_toggle", {
        checklist_id: checklistId,
        section_id: sectionId,
        step_id: stepId,
        checked: input.checked
      });
    };
    document.addEventListener("change", onChange);
    return () => document.removeEventListener("change", onChange);
  }, []);

  return null;
}
