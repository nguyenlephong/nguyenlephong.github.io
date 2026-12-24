import assert from 'node:assert/strict'
import test from 'node:test'
import { tolerateTranslatedText } from '../src/lib/translated-dom.ts'

class FakeNode {
  parentNode = null
  childNodes = []
  constructor(nodeName) {
    this.nodeName = nodeName
  }
  insertBefore(node, before) {
    if (before && before.parentNode !== this) throw new Error('NotFoundError')
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, node)
    node.parentNode = this
    return node
  }
  removeChild(node) {
    if (node.parentNode !== this) throw new Error('NotFoundError')
    this.childNodes.splice(this.childNodes.indexOf(node), 1)
    node.parentNode = null
    return node
  }
}
tolerateTranslatedText(FakeNode.prototype)

test('a translated page survives React inserting before, or removing, text that Translate replaced', () => {
  const button = new FakeNode('BUTTON')
  const [icon, font, badge, text] = ['SVG', 'FONT', 'SPAN', '#text'].map((name) => new FakeNode(name))
  button.insertBefore(font, null)
  button.insertBefore(badge, null)

  button.insertBefore(icon, text)
  assert.deepEqual(button.childNodes, [icon, font, badge])
  assert.equal(button.removeChild(text), text)

  button.insertBefore(text, badge)
  button.removeChild(icon)
  assert.deepEqual(button.childNodes, [font, text, badge])
})
