export type AppSelector = { names: string[]; path?: string; titles?: string[]; fallbackNames?: string[] };
export const COMPANIONS = [
	{ uuid: "com.windowstoolkit.vscode", name: "VS Code", kinds: ["vscode"], match: /visual studio code|\bvs ?code\b|vscodium|\bcode( - insiders)?\.exe\b|Microsoft\.VisualStudioCode/i, selector: { names: ["Code", "Code - Insiders", "VSCodium"] } },
	{ uuid: "com.windowstoolkit.chatgpt", name: "ChatGPT", kinds: [] as string[], match: /chatgpt|OpenAI\.(ChatGPT|Codex)/i, selector: { names: ["ChatGPT", "Codex"], path: "(?:OpenAI\\.(?:Codex|ChatGPT)|[\\\\/]ChatGPT[\\\\/])" } },
	{ uuid: "com.windowstoolkit.claude", name: "Claude", kinds: [] as string[], match: /\bclaude\b/i, selector: { names: ["Claude"], path: "(?:[\\\\/]Claude(?:_[^\\\\/]+)?[\\\\/]|[\\\\/]Anthropic[\\\\/])" } },
	{ uuid: "com.windowstoolkit.thinkorswim", name: "thinkorswim", kinds: [] as string[], match: /thinkorswim/i, selector: { names: ["thinkorswim", "javaw", "java"], path: "[\\\\/]thinkorswim(?:[\\\\/]|\\.exe$)" } },
	{ uuid: "com.windowstoolkit.fidelitytrader", name: "Fidelity Trader+", kinds: [] as string[], match: /Fidelity Trader\+|FidelityTraderPlus|68D72461-B3DB-4FE2-AE47-50EF0FD7254F|com\.fidelity\.activetrader/i, selector: { names: ["Fidelity Trader+", "FidelityTraderPlus"], fallbackNames: ["ActiveTraderPro"], titles: ["Fidelity Trader+"], path: "(?:68D72461-B3DB-4FE2-AE47-50EF0FD7254F_|FidelityTraderPlus|Fidelity Trader\\+|com\\.fidelity\\.activetrader)" } },
];

function sameProcess(actual: string, expected: string): boolean {
	return actual.replace(/\.exe$/i, "").toLowerCase() === expected.replace(/\.exe$/i, "").toLowerCase();
}
function pathMatches(selector: AppSelector, path: string): boolean {
	return !!selector.path && !!path && new RegExp(selector.path, "i").test(path);
}
function titleMatches(selector: AppSelector, title: string): boolean {
	if (!title || !selector.titles?.length) return false;
	const hay = title.toLowerCase();
	return selector.titles.some((t) => hay.includes(t.toLowerCase()));
}

/**
 * Identify the configured desktop app.
 * Unique product process names match even when the install folder or package family changes.
 * Legacy executable names still need a Fidelity Trader+ path or window title so classic ATP is ignored.
 */
export function matchesApp(selector: AppSelector, name: string, path = "", title = ""): boolean {
	const primary = selector.names.some((n) => sameProcess(name, n));
	const fallback = (selector.fallbackNames || []).some((n) => sameProcess(name, n));
	if (!primary && !fallback) return false;
	if (primary) {
		// Other companions still require the configured executable path when one is set.
		if (!selector.titles?.length && !selector.fallbackNames?.length) return !selector.path || pathMatches(selector, path);
		return true;
	}
	return pathMatches(selector, path) || titleMatches(selector, title);
}
