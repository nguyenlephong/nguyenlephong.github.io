type NodeMethods = Pick<Node, 'insertBefore' | 'removeChild'>

/**
 * Google Translate swaps every text node for a <font> element, so React later points at text that is gone. The
 * browser throws and React blanks the page (facebook/react#11538). Put the new node where the translated text is.
 */
export function tolerateTranslatedText(proto: NodeMethods) {
  const { insertBefore, removeChild } = proto
  proto.insertBefore = function <T extends Node>(this: Node, node: T, before: Node | null): T {
    const at = before && before.parentNode !== this
      ? [...this.childNodes].find((child) => child.nodeName === 'FONT') ?? null
      : before
    return insertBefore.call(this, node, at) as T
  }
  proto.removeChild = function <T extends Node>(this: Node, node: T): T {
    return node.parentNode === this ? (removeChild.call(this, node) as T) : node
  }
}
