import { test } from 'node:test'
import assert from 'node:assert/strict'
import { merge3 } from '../src/merge.js'

const t = (id, extra = {}) => ({ id, title: id, done: false, ...extra })

test('내가 안 바꿨으면 서버 것을 그대로 쓴다', () => {
  const base = { todos: [t('a')] }, server = { todos: [t('a'), t('ai')] }
  assert.deepEqual(merge3(base, base, server), server)
})
test('서버가 안 바뀌었으면 내 것을 쓴다', () => {
  const base = { todos: [t('a')] }, local = { todos: [t('a'), t('me')] }
  assert.deepEqual(merge3(base, local, base), local)
})
test('AI가 할 일을 추가하고 내가 일기를 쓴 경우 둘 다 남는다', () => {
  const base = { todos: [t('a')], diary: {} }
  const local = { todos: [t('a')], diary: { '2026-12-09': { memo: '좋은 날' } } }
  const server = { todos: [t('a'), t('ai')], diary: {} }
  const m = merge3(base, local, server)
  assert.deepEqual(m.todos.map((x) => x.id), ['a', 'ai'])
  assert.equal(m.diary['2026-12-09'].memo, '좋은 날')
})
test('양쪽이 같은 목록에 추가해도 둘 다 남는다', () => {
  const base = { todos: [t('a')] }
  const local = { todos: [t('a'), t('me')] }, server = { todos: [t('a'), t('ai')] }
  assert.deepEqual(merge3(base, local, server).todos.map((x) => x.id), ['a', 'ai', 'me'])
})
test('내가 지운 항목은 서버가 그대로면 지워진 채로, 서버가 고쳤으면 살린다', () => {
  const base = { todos: [t('a'), t('b')] }
  const local = { todos: [t('a')] }
  assert.deepEqual(merge3(base, local, { todos: [t('a'), t('b'), t('c')] }).todos.map((x) => x.id), ['a', 'c'])
  assert.deepEqual(merge3(base, local, { todos: [t('a'), t('b', { done: true })] }).todos.map((x) => x.id), ['a', 'b'])
})
test('AI가 완료 처리한 할 일과 내가 고친 다른 할 일이 모두 반영된다', () => {
  const base = { todos: [t('a'), t('b')] }
  const local = { todos: [t('a', { title: '수정' }), t('b')] }
  const server = { todos: [t('a'), t('b', { done: true })] }
  const m = merge3(base, local, server)
  assert.equal(m.todos[0].title, '수정')
  assert.equal(m.todos[1].done, true)
})
test('같은 값을 양쪽에서 바꾸면 내 화면 우선', () => {
  assert.equal(merge3({ n: 1 }, { n: 2 }, { n: 3 }).n, 2)
})
