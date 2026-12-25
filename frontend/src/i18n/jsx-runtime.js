import { Fragment, jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime'
import { translateProps } from './core'

export { Fragment }
export const jsx = (type, props, key) => _jsx(type, translateProps(props), key)
export const jsxs = (type, props, key) => _jsxs(type, translateProps(props), key)
