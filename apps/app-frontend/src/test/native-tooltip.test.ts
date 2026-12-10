// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import {
    baseParse,
    type ElementNode,
    type RootNode,
    type TemplateChildNode,
} from '@vue/compiler-dom'
import { parse } from '@vue/compiler-sfc'
import { expect, it } from 'vitest'

function nativeTitles(source: string): string[] {
    const template = parse(source).descriptor.template
    if (!template) return []
    const found: string[] = []
    function visit(node: RootNode | TemplateChildNode) {
        if (node.type === 1) {
            const element = node as ElementNode
            // An iframe title names its embedded document for assistive technology.
            const forwardsTitle = [
                'Button',
                'ButtonStyled',
                'IconButton',
                'AutoLink',
                'RouterLink',
            ].includes(element.tag)
            if ((element.tagType === 0 || forwardsTitle) && element.tag !== 'iframe') {
                for (const prop of element.props) {
                    if (
                        (prop.type === 6 && prop.name === 'title') ||
                        (prop.type === 7 &&
                            prop.name === 'bind' &&
                            prop.arg?.type === 4 &&
                            prop.arg.content === 'title')
                    ) {
                        found.push(`${element.tag}:${prop.loc.start.line}`)
                    }
                }
            }
        }
        if ('children' in node) node.children.forEach(visit)
    }
    visit(baseParse(template.content))
    return found
}

it('distinguishes native hover titles from component and document titles', () => {
    expect(
        nativeTitles(
            '<template><button title="Download" /><span :title="path" /><Button title="Copy" /></template>',
        ),
    ).toHaveLength(3)
    expect(
        nativeTitles(
            '<template><SettingsSection title="Downloads" /><iframe title="Preview" /></template>',
        ),
    ).toEqual([])
})

it('uses custom tooltips throughout desktop and shared UI templates', () => {
    const violations: string[] = []
    for (const root of [
        new URL('../', import.meta.url),
        new URL('../../../../packages/ui/src/', import.meta.url),
    ]) {
        const directory = fileURLToPath(root)
        for (const relative of readdirSync(directory, { recursive: true, encoding: 'utf8' })) {
            if (!relative.endsWith('.vue')) continue
            const source = readFileSync(new URL(relative.replaceAll('\\', '/'), root), 'utf8')
            for (const location of nativeTitles(source)) violations.push(`${relative}:${location}`)
        }
    }
    expect(violations, 'Replace native hover titles with v-tooltip').toEqual([])
})
