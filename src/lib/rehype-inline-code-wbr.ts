interface HastText {
  type: "text";
  value: string;
}

interface HastElement {
  type: "element";
  tagName: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

interface HastParent {
  type: string;
  children?: HastNode[];
}

type HastNode = HastText | HastElement | HastParent;

const MIN_TOKEN_LENGTH = 24;

// Insert soft break points (<wbr>) after structural separators inside long
// unbroken tokens (URLs, MQTT topics, paths, JSON snippets, C++/Python calls)
// while keeping short inline code intact and avoiding awkward breaks like
// leading `/` or inside `://` / `...`.
const BREAK_AFTER =
  /(?::\/\/|\/\/|::|->|(?<=\S)\/|[?&=,:]|\((?!\))|(?<=[\w)\]])\.(?!\.))(?=\S)/g;

function isElement(node: HastNode): node is HastElement {
  return node.type === "element" && "tagName" in node;
}

function isText(node: HastNode): node is HastText {
  return node.type === "text" && "value" in node;
}

function splitLongInlineCodeText(value: string): HastNode[] | null {
  const parts = value.split(/(\s+)/);
  const out: HastNode[] = [];
  let buffer = "";
  let changed = false;

  const flush = () => {
    if (buffer.length > 0) {
      out.push({ type: "text", value: buffer });
      buffer = "";
    }
  };

  for (const part of parts) {
    if (part.length === 0) continue;

    if (/^\s+$/.test(part) || part.length < MIN_TOKEN_LENGTH) {
      buffer += part;
      continue;
    }

    BREAK_AFTER.lastIndex = 0;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = BREAK_AFTER.exec(part)) !== null) {
      const end = match.index + match[0].length;
      buffer += part.slice(lastIndex, end);
      flush();
      out.push({ type: "element", tagName: "wbr", properties: {}, children: [] });
      lastIndex = end;
      changed = true;
    }

    buffer += part.slice(lastIndex);
  }

  if (!changed) return null;

  flush();
  return out;
}

function walk(node: HastNode, inPre: boolean, inInlineCode: boolean): void {
  if (!("children" in node) || !Array.isArray(node.children)) return;

  const nextChildren: HastNode[] = [];

  for (const child of node.children) {
    if (isText(child) && inInlineCode && !inPre) {
      const split = splitLongInlineCodeText(child.value);
      if (split) {
        nextChildren.push(...split);
        continue;
      }
    } else if (isElement(child)) {
      const childInPre = inPre || child.tagName === "pre";
      const childInInlineCode =
        !childInPre && (inInlineCode || child.tagName === "code");
      walk(child, childInPre, childInInlineCode);
    } else {
      walk(child, inPre, inInlineCode);
    }

    nextChildren.push(child);
  }

  node.children = nextChildren;
}

export function rehypeInlineCodeWbr() {
  return function transformer(tree: HastNode): void {
    walk(tree, false, false);
  };
}
