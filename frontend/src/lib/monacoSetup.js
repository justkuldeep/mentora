import { loader } from '@monaco-editor/react';

let loaderConfigured = false;
let monacoEnhanced = false;

export function ensureMonacoConfigured() {
  if (loaderConfigured) return;
  loaderConfigured = true;

  // Serve pre-built Monaco assets locally from Vite (/monaco/vs) with zero external CDN dependency
  loader.config({
    paths: {
      vs: '/monaco/vs',
    },
  });
}

export function configureMonacoInstance(monaco) {
  if (monacoEnhanced || !monaco) return;
  monacoEnhanced = true;

  // Obsidian Black + Light Sand + Wine Red dark theme
  monaco.editor.defineTheme('btlt-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '8A7B6A', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'E28497', fontStyle: 'bold' },
      { token: 'string', foreground: 'E6CFAF' },
      { token: 'number', foreground: 'D6A883' },
      { token: 'type', foreground: 'F5EFE6', fontStyle: 'bold' },
    ],
    colors: {
      'editor.background': '#0D0A0B',
      'editor.foreground': '#F5EFE6',
      'editorLineNumber.foreground': '#61554A',
      'editorLineNumber.activeForeground': '#E28497',
      'editor.lineHighlightBackground': '#1A1315',
      'editor.selectionBackground': '#7A1C2E55',
      'editorCursor.foreground': '#D17A8D',
      'editorWidget.background': '#141011',
      'editorWidget.border': '#2E2527',
    },
  });

  // Light Sand + Wine Red + Obsidian Black light theme
  monaco.editor.defineTheme('btlt-sand', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '8A7B6A', fontStyle: 'italic' },
      { token: 'keyword', foreground: '7A1C2E', fontStyle: 'bold' },
      { token: 'string', foreground: '5E1423' },
      { token: 'number', foreground: '94253B' },
      { token: 'type', foreground: '1A1515', fontStyle: 'bold' },
    ],
    colors: {
      'editor.background': '#FBF8F3',
      'editor.foreground': '#120E0F',
      'editorLineNumber.foreground': '#9B8C7B',
      'editorLineNumber.activeForeground': '#7A1C2E',
      'editor.lineHighlightBackground': '#F3EADF',
      'editor.selectionBackground': '#7A1C2E26',
      'editorCursor.foreground': '#7A1C2E',
      'editorWidget.background': '#F5EFE6',
      'editorWidget.border': '#DFD2BE',
    },
  });

  // Register helpful IDE auto-completion snippets for Python, C++, and Java
  const registerSnippets = (languageId, items) => {
    monaco.languages.registerCompletionItemProvider(languageId, {
      provideCompletionItems(model, position) {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        };
        return {
          suggestions: items.map((item) => ({
            ...item,
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            range,
          })),
        };
      },
    });
  };

  registerSnippets('python', [
    { label: 'def', detail: 'Function definition', insertText: 'def ${1:func_name}(${2:args}):\n    ${3:pass}' },
    { label: 'class', detail: 'Class definition', insertText: 'class ${1:ClassName}:\n    def __init__(self${2:, args}):\n        ${3:pass}' },
    { label: 'for', detail: 'For loop', insertText: 'for ${1:item} in ${2:iterable}:\n    ${3:pass}' },
    { label: 'ifmain', detail: 'Entry point guard', insertText: 'if __name__ == "__main__":\n    ${1:main()}' },
    { label: 'try', detail: 'Try/Except block', insertText: 'try:\n    ${1:pass}\nexcept Exception as err:\n    print(f"Error: {err}")' },
    { label: 'print', detail: 'Print formatted output', insertText: 'print(f"${1:value}")' },
    { label: 'dataclass', detail: 'Python dataclass', insertText: '@dataclass\nclass ${1:Model}:\n    ${2:name}: str' },
  ]);

  registerSnippets('cpp', [
    { label: 'cout', detail: 'Standard output line', insertText: 'std::cout << ${1:value} << std::endl;' },
    { label: 'for', detail: 'Index for-loop', insertText: 'for (size_t ${1:i} = 0; ${1:i} < ${2:n}; ++${1:i}) {\n    ${3}\n}' },
    { label: 'forrange', detail: 'Range-based for-loop', insertText: 'for (const auto& ${1:item} : ${2:container}) {\n    ${3}\n}' },
    { label: 'vector', detail: 'std::vector declaration', insertText: 'std::vector<${1:int}> ${2:items} = {${3}};' },
    { label: 'main', detail: 'C++ main function', insertText: 'int main() {\n    ${1}\n    return 0;\n}' },
  ]);

  registerSnippets('java', [
    { label: 'sout', detail: 'System.out.println', insertText: 'System.out.println(${1:value});' },
    { label: 'psvm', detail: 'Java main method', insertText: 'public static void main(String[] args) {\n    ${1}\n}' },
    { label: 'fori', detail: 'Indexed for loop', insertText: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n    ${3}\n}' },
    { label: 'foreach', detail: 'Enhanced for loop', insertText: 'for (${1:var} ${2:item} : ${3:collection}) {\n    ${4}\n}' },
    { label: 'try', detail: 'Try/Catch block', insertText: 'try {\n    ${1}\n} catch (Exception e) {\n    System.err.println(e.getMessage());\n}' },
  ]);
}
