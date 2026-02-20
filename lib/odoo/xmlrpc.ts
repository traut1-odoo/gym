/**
 * Minimal XML-RPC client for Odoo's external API.
 * Handles the subset of XML-RPC that Odoo uses — no DOM or external packages required.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

interface XmlNode {
  tag: string;
  text: string;
  children: XmlNode[];
}

// ─── XML Builder ──────────────────────────────────────────────────────────────

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "<value><nil/></value>";
  }
  if (typeof value === "boolean") {
    return `<value><boolean>${value ? 1 : 0}</boolean></value>`;
  }
  if (typeof value === "number" && Number.isInteger(value)) {
    return `<value><int>${value}</int></value>`;
  }
  if (typeof value === "number") {
    return `<value><double>${value}</double></value>`;
  }
  if (typeof value === "string") {
    return `<value><string>${escapeXml(value)}</string></value>`;
  }
  if (Array.isArray(value)) {
    const data = value.map(buildValue).join("");
    return `<value><array><data>${data}</data></array></value>`;
  }
  if (typeof value === "object") {
    const members = Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => `<member><name>${escapeXml(k)}</name>${buildValue(v)}</member>`)
      .join("");
    return `<value><struct>${members}</struct></value>`;
  }
  return `<value><string>${escapeXml(String(value))}</string></value>`;
}

function buildMethodCall(method: string, params: unknown[]): string {
  const paramXml = params.map((p) => `<param>${buildValue(p)}</param>`).join("");
  return `<?xml version='1.0'?><methodCall><methodName>${escapeXml(method)}</methodName><params>${paramXml}</params></methodCall>`;
}

// ─── XML Parser ───────────────────────────────────────────────────────────────

function parseXml(xml: string): XmlNode {
  // Strip XML declaration and comments
  xml = xml
    .replace(/<\?xml[^>]*\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();

  let pos = 0;

  function skipWs() {
    while (pos < xml.length && /\s/.test(xml[pos])) pos++;
  }

  function readTagName(): string {
    const start = pos;
    while (pos < xml.length && !/[\s>/]/.test(xml[pos])) pos++;
    return xml.slice(start, pos);
  }

  function skipAttributes() {
    // Skip tag attributes (XML-RPC doesn't use meaningful attributes)
    while (pos < xml.length && xml[pos] !== ">" && xml[pos] !== "/") {
      if (xml[pos] === '"') {
        pos++;
        while (pos < xml.length && xml[pos] !== '"') pos++;
        pos++;
      } else if (xml[pos] === "'") {
        pos++;
        while (pos < xml.length && xml[pos] !== "'") pos++;
        pos++;
      } else {
        pos++;
      }
    }
  }

  function readNode(): XmlNode {
    skipWs();
    if (pos >= xml.length) return { tag: "", text: "", children: [] };

    if (xml[pos] !== "<") {
      // Text content
      const end = xml.indexOf("<", pos);
      const raw = xml.slice(pos, end === -1 ? xml.length : end);
      pos = end === -1 ? xml.length : end;
      const text = raw
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .trim();
      return { tag: "#text", text, children: [] };
    }

    pos++; // skip <
    const tag = readTagName();
    skipAttributes();
    skipWs();

    // Self-closing tag?
    if (xml[pos] === "/") {
      pos += 2; // skip />
      return { tag, text: "", children: [] };
    }

    if (xml[pos] === ">") pos++; // skip >

    const children: XmlNode[] = [];
    let text = "";

    while (pos < xml.length) {
      skipWs();
      if (xml[pos] === "<" && xml[pos + 1] === "/") {
        // Closing tag — consume it
        const end = xml.indexOf(">", pos);
        pos = end === -1 ? xml.length : end + 1;
        break;
      }
      const child = readNode();
      if (child.tag === "#text") {
        text += child.text;
      } else if (child.tag) {
        children.push(child);
      }
    }

    return { tag, text: text.trim(), children };
  }

  return readNode();
}

function nodeToValue(node: XmlNode): unknown {
  if (node.tag === "value") {
    if (node.children.length === 0) {
      // Bare string value (no type wrapper)
      return node.text;
    }
    return nodeToValue(node.children[0]);
  }

  switch (node.tag) {
    case "int":
    case "i4":
    case "i8":
      return parseInt(node.text || "0", 10);

    case "double":
      return parseFloat(node.text || "0");

    case "boolean":
      return node.text === "1";

    case "string":
      return node.text || "";

    case "nil":
      return null;

    case "array": {
      const data = node.children.find((c) => c.tag === "data");
      if (!data) return [];
      return data.children
        .filter((c) => c.tag === "value")
        .map((c) => nodeToValue(c));
    }

    case "struct": {
      const result: Record<string, unknown> = {};
      for (const member of node.children.filter((c) => c.tag === "member")) {
        const nameNode = member.children.find((c) => c.tag === "name");
        const valNode = member.children.find((c) => c.tag === "value");
        if (nameNode && valNode) {
          result[nameNode.text] = nodeToValue(valNode);
        }
      }
      return result;
    }

    default:
      return node.text;
  }
}

function findDescendant(node: XmlNode, tag: string): XmlNode | undefined {
  if (node.tag === tag) return node;
  for (const child of node.children) {
    const found = findDescendant(child, tag);
    if (found) return found;
  }
  return undefined;
}

// ─── Main call ────────────────────────────────────────────────────────────────

export async function xmlrpcCall(
  url: string,
  method: string,
  params: unknown[]
): Promise<unknown> {
  const body = buildMethodCall(method, params);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        "User-Agent": "GymRevenueOS/1.0",
      },
      body,
      // 15 second timeout via AbortController
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    throw new Error(
      `Cannot reach Odoo at ${url}: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  if (!response.ok) {
    throw new Error(`Odoo HTTP ${response.status}: ${response.statusText}`);
  }

  const text = await response.text();
  const root = parseXml(text);

  // Fault response
  const faultNode = findDescendant(root, "fault");
  if (faultNode) {
    const valNode = faultNode.children.find((c) => c.tag === "value");
    if (valNode) {
      const fault = nodeToValue(valNode) as Record<string, unknown>;
      throw new Error(
        `Odoo error: ${fault.faultString ?? fault.faultCode ?? "Unknown fault"}`
      );
    }
    throw new Error("Odoo XML-RPC fault");
  }

  // Normal response
  const paramsNode = findDescendant(root, "params");
  const paramNode = paramsNode?.children.find((c) => c.tag === "param");
  const valueNode = paramNode?.children.find((c) => c.tag === "value");

  if (!valueNode) {
    throw new Error("No return value in Odoo XML-RPC response");
  }

  return nodeToValue(valueNode);
}
