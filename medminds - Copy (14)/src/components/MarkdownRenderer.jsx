import React from "react";

/**
 * Lightweight, safe Markdown renderer component for MediCase AI Assistant.
 * Renders headings, bold text, bullet/numbered lists, tables, and blockquotes.
 */
export const MarkdownRenderer = ({ content }) => {
  if (!content || typeof content !== "string") return null;

  const lines = content.split(/\r?\n/);
  const elements = [];
  let inTable = false;
  let tableHeader = [];
  let tableRows = [];
  let listItems = [];
  let listType = null; // 'ul' | 'ol'
  let keyIdx = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    const ListTag = listType === "ol" ? "ol" : "ul";
    const listClass = listType === "ol" ? "list-decimal list-inside space-y-1 my-2 text-slate-200 text-xs" : "list-disc list-inside space-y-1 my-2 text-slate-200 text-xs";
    elements.push(
      <ListTag key={`list_${keyIdx++}`} className={listClass}>
        {listItems.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            {parseInlineMarkdown(item)}
          </li>
        ))}
      </ListTag>
    );
    listItems = [];
    listType = null;
  };

  const flushTable = () => {
    if (!inTable) return;
    elements.push(
      <div key={`table_wrap_${keyIdx++}`} className="my-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70 p-1">
        <table className="w-full text-left text-xs border-collapse">
          {tableHeader.length > 0 && (
            <thead>
              <tr className="bg-slate-900 border-b border-slate-800 text-teal-300 font-bold">
                {tableHeader.map((cell, idx) => (
                  <th key={idx} className="px-3 py-2 border-r border-slate-800/60 last:border-r-0">
                    {parseInlineMarkdown(cell)}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {tableRows.map((row, rIdx) => (
              <tr key={rIdx} className="border-b border-slate-800/40 hover:bg-slate-900/50 transition-colors last:border-b-0">
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3 py-2 text-slate-300 border-r border-slate-800/40 last:border-r-0">
                    {parseInlineMarkdown(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    inTable = false;
    tableHeader = [];
    tableRows = [];
  };

  const parseInlineMarkdown = (text) => {
    if (!text) return "";
    // Replace **bold**
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={i} className="font-bold text-slate-100">{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();
    const trimmed = line.trim();

    // Table row detection e.g. | col1 | col2 |
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      flushList();
      const cells = trimmed
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());

      // Check if divider line e.g. |---|---|
      if (cells.every((c) => /^:?-+:?$/.test(c))) {
        continue;
      }

      if (!inTable) {
        inTable = true;
        tableHeader = cells;
      } else {
        tableRows.push(cells);
      }
      continue;
    } else if (inTable) {
      flushTable();
    }

    // Headings
    if (trimmed.startsWith("# ")) {
      flushList();
      elements.push(
        <h1 key={`h1_${keyIdx++}`} className="text-base font-bold text-teal-300 mt-4 mb-2 pb-1 border-b border-teal-500/30">
          {parseInlineMarkdown(trimmed.slice(2))}
        </h1>
      );
      continue;
    }

    if (trimmed.startsWith("## ")) {
      flushList();
      elements.push(
        <h2 key={`h2_${keyIdx++}`} className="text-sm font-bold text-teal-300 mt-3.5 mb-1.5 flex items-center gap-1.5">
          {parseInlineMarkdown(trimmed.slice(3))}
        </h2>
      );
      continue;
    }

    if (trimmed.startsWith("### ")) {
      flushList();
      elements.push(
        <h3 key={`h3_${keyIdx++}`} className="text-xs font-bold text-teal-400 mt-3 mb-1">
          {parseInlineMarkdown(trimmed.slice(4))}
        </h3>
      );
      continue;
    }

    // Unordered list item (- or *)
    if (/^[\-\*]\s+/.test(trimmed)) {
      if (listType !== "ul") {
        flushList();
        listType = "ul";
      }
      listItems.push(trimmed.replace(/^[\-\*]\s+/, ""));
      continue;
    }

    // Numbered list item (1. )
    if (/^\d+\.\s+/.test(trimmed)) {
      if (listType !== "ol") {
        flushList();
        listType = "ol";
      }
      listItems.push(trimmed.replace(/^\d+\.\s+/, ""));
      continue;
    }

    // If normal text, flush any list
    flushList();

    if (!trimmed) {
      elements.push(<div key={`blank_${keyIdx++}`} className="h-1.5" />);
      continue;
    }

    // Normal paragraph line
    elements.push(
      <p key={`p_${keyIdx++}`} className="leading-relaxed text-slate-200 text-xs my-1">
        {parseInlineMarkdown(trimmed)}
      </p>
    );
  }

  flushList();
  flushTable();

  return <div className="space-y-1 text-xs">{elements}</div>;
};
