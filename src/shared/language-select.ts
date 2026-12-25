import { SOURCE_LANGUAGES, TARGET_LANGUAGES } from "./languages";

export function fillLanguageSelects(
  source: HTMLSelectElement,
  target: HTMLSelectElement
): void {
  const pairs = [
    [source, SOURCE_LANGUAGES],
    [target, TARGET_LANGUAGES],
  ] as const;
  for (const [select, languages] of pairs) {
    select.replaceChildren(
      ...languages.map((lang) => {
        const option = document.createElement("option");
        option.value = lang.code;
        option.textContent =
          lang.code === "auto" || lang.name === lang.nativeName
            ? lang.name
            : `${lang.name} (${lang.nativeName})`;
        return option;
      })
    );
  }
}
