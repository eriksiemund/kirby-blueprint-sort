const vscode = require("vscode");
const YAML = require("yaml");
const { isMap, isSeq } = YAML;

const ROOT_GROUPS = new Set(["fields", "sections", "columns"]);
const DIRECT_SORT = new Set(["image", "options", "accept"]);

const ORDER_BY_CONTEXT = {
    field: [
        "label",
        "type",
        "extends",
        "width",
        "layout",
        "size",

        "placeholder",
        "icon",
        "help",
        "info",
        "before",
        "after",

        "default",
        "required",
        "disabled",
        "autofocus",

        "multiple",
        "min",
        "max",
        "limit",
        "step",
        "notation",
        "format",

        "translate",

        "font",
        "minlength",
        "maxlength",
        "pattern",
        "spellcheck",
        "buttons",
        "marks",
        "nodes",
        "inline",
        "toolbar",

        "fieldsets",
        "layouts",
        "selector",
        "settings",
        "pretty",

        "time",
        "display",
        "calendar",
        "clock",

        "columns",
        "sortable",
        "duplicates",
        "flip",

        "text",

        "empty",
        "sort",
        "query",
        "options",
        "search",
        "separator",

        "uploads",
        "template",
        "image",
        "accept",
        "parent",

        "when",
    ],

    section: [
        "label",
        "type",
        "width",
        "layout",
        "size",
        "columns",

        "template",
        "templates",
        "query",
        "parent",
        "status",

        "sortBy",
        "sortable",
        "flip",

        "min",
        "max",
        "limit",
        "search",

        "uploads",
        "accept",
        "image",

        "empty",
        "info",
        "text",
        "theme",
        "reports",

        "fields",

        "create",

        "when",
    ],

    column: ["width", "sticky", "sections", "fields"],

    image: ["query", "icon", "ratio", "cover", "back", "color"],

    options: ["value", "text", "label", "icon", "info", "disabled"],

    accept: ["mime", "type", "maxsize", "minsize"],
};

function sortPairs(pairs, order) {
    if (!order?.length) return pairs;
    const known = new Array(order.length);
    const rest = [];
    for (const pair of pairs) {
        const key = String(pair.key);
        const idx = order.indexOf(key);
        if (idx !== -1) {
            known[idx] = pair;
        } else {
            rest.push(pair);
        }
    }
    return [...known.filter(Boolean), ...rest];
}

function processNode(node, path = []) {
    if (isSeq(node)) {
        node.items.forEach((item) => processNode(item, path));
        return;
    }
    if (!isMap(node)) return;

    const currentKey = path.at(-1);

    if (ROOT_GROUPS.has(currentKey)) {
        const context =
            currentKey === "sections"
                ? "section"
                : currentKey === "columns"
                  ? "column"
                  : "field";
        const order = ORDER_BY_CONTEXT[context] ?? [];

        node.items.forEach((pair) => {
            const childKey = String(pair.key);
            const value = pair.value;
            if (!isMap(value)) return;
            // Fix: include currentKey in path so nested groups resolve correctly
            processNode(value, [...path, currentKey, childKey]);
            value.items = sortPairs(value.items, order);
        });
        return;
    }

    if (DIRECT_SORT.has(currentKey)) {
        const order = ORDER_BY_CONTEXT[currentKey] ?? [];
        node.items.forEach((pair) => {
            processNode(pair.value, [...path, String(pair.key)]);
        });
        node.items = sortPairs(node.items, order);
        return;
    }

    node.items.forEach((pair) => {
        const key = String(pair.key);
        const value = pair.value;
        if (isMap(value) || isSeq(value)) {
            processNode(value, [...path, key]);
        }
    });
}

function isLikelyKirbyBlueprint(yamlDoc) {
    if (!isMap(yamlDoc.contents)) return false;
    const topLevelKeys = yamlDoc.contents.items.map((p) => String(p.key));
    const kirbyKeys = [
        "fields",
        "sections",
        "columns",
        "title",
        "tabs",
        "icon",
        "num",
    ];
    return topLevelKeys.some((k) => kirbyKeys.includes(k));
}

function activate(context) {
    const disposable = vscode.commands.registerCommand(
        "kirby-blueprint-sort.sortBlueprint",
        async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) return;

            const doc = editor.document;
            if (doc.languageId !== "yaml") return;

            const text = doc.getText();
            if (!text.trim()) return;

            let yamlDoc;
            try {
                // yaml v2: comments are preserved by default, no extra options needed
                yamlDoc = YAML.parseDocument(text);
            } catch (e) {
                vscode.window.showErrorMessage(
                    `Kirby Sort: invalid YAML — ${e.message}`,
                );
                return;
            }

            if (!yamlDoc.contents) return;

            if (!isLikelyKirbyBlueprint(yamlDoc)) {
                const proceed = await vscode.window.showWarningMessage(
                    "This file does not look like a Kirby blueprint. Sort anyway?",
                    "Yes",
                    "No",
                );
                if (proceed !== "Yes") return;
            }

            processNode(yamlDoc.contents, []);

            const output = yamlDoc.toString();
            if (output === text) return; // nothing changed, stay silent

            const fullRange = new vscode.Range(
                doc.positionAt(0),
                doc.positionAt(text.length),
            );

            await editor.edit(
                (editBuilder) => editBuilder.replace(fullRange, output),
                { undoStopBefore: true, undoStopAfter: true },
            );
        },
    );

    context.subscriptions.push(disposable);
}

function deactivate() {}

module.exports = { activate, deactivate };

// // The module 'vscode' contains the VS Code extensibility API
// // Import the module and reference it with the alias vscode in your code below
// const vscode = require('vscode');

// // This method is called when your extension is activated
// // Your extension is activated the very first time the command is executed

// /**
//  * @param {vscode.ExtensionContext} context
//  */
// function activate(context) {

// 	// Use the console to output diagnostic information (console.log) and errors (console.error)
// 	// This line of code will only be executed once when your extension is activated
// 	console.log('Congratulations, your extension "kirby-blueprint-sort" is now active!');

// 	// The command has been defined in the package.json file
// 	// Now provide the implementation of the command with  registerCommand
// 	// The commandId parameter must match the command field in package.json
// 	const disposable = vscode.commands.registerCommand('kirby-blueprint-sort.helloWorld', function () {
// 		// The code you place here will be executed every time your command is executed

// 		// Display a message box to the user
// 		vscode.window.showInformationMessage('Hello World from kirby-blueprint-sort!');
// 	});

// 	context.subscriptions.push(disposable);
// }

// // This method is called when your extension is deactivated
// function deactivate() {}

// module.exports = {
// 	activate,
// 	deactivate
// }
