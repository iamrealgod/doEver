import { Fragment, memo, type ReactNode } from "react";
import { Lexer, type Tokens } from "marked";
import { Copy } from "@/components/Copy";

// Build React nodes directly, without interpreting model HTML or fetching remote images.
export function renderBlock(token: Tokens.Generic): ReactNode {
  const children = token.tokens ? nodes(token.tokens) : token.text;
  switch (token.type) {
    case "space":
      return null;
    case "br":
      return <br />;
    case "hr":
      return <hr />;
    case "strong":
      return <strong>{children}</strong>;
    case "em":
      return <em>{children}</em>;
    case "del":
      return <del>{children}</del>;
    case "heading":
      return <h3>{children}</h3>;
    case "paragraph":
      return <p>{children}</p>;
    case "blockquote":
      return <blockquote>{children}</blockquote>;
    case "codespan":
      return <code>{token.text}</code>;
    case "code":
      return (
        <figure>
          <div>
            {token.lang || "代码"}
            <Copy text={token.text} />
          </div>
          <pre>
            <code>{token.text}</code>
          </pre>
        </figure>
      );
    case "list": {
      const List = token.ordered ? "ol" : "ul";
      return (
        <List start={token.ordered ? token.start : undefined}>
          {nodes(token.items)}
        </List>
      );
    }
    case "list_item":
      return <li>{children}</li>;
    case "link":
      return /^https?:\/\//i.test(token.href) ? (
        <a href={token.href} target="_blank" rel="noreferrer">
          {children}
        </a>
      ) : (
        children
      );
    case "table":
      return (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {token.header.map((cell: Tokens.TableCell, i: number) => (
                  <th key={i}>{nodes(cell.tokens)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {token.rows.map((row: Tokens.TableCell[], i: number) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{nodes(cell.tokens)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return children ?? token.raw;
  }
}
function nodes(tokens: Tokens.Generic[]): ReactNode {
  return tokens.map((token, i) => (
    <Fragment key={i}>{renderBlock(token)}</Fragment>
  ));
}
export const Answer = memo(function Answer({ text }: { text: string }) {
  let content: ReactNode;
  try {
    content = nodes(Lexer.lex(text, { gfm: true, breaks: true }));
  } catch {
    content = <p>{text}</p>;
  }
  return <div className="answer-text">{content}</div>;
});
