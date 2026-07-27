/**
 * plugins/vuetify.ts
 *
 * Framework documentation: https://vuetifyjs.com`
 */

// Styles
import 'vuetify/styles'

// Composables
import {createVuetify} from 'vuetify'
import {aliases, mdi} from 'vuetify/iconsets/mdi-svg'

// Form inputs share one deliberate density here instead of per-field `density`
// props. We use `comfortable` (never `compact`) so data-entry forms are not
// cramped, and `persistentHint` so a field's hint is always visible rather than
// popping in on focus — showing/hiding a hint no longer changes the field height,
// which is what made forms jarring to move around in. Non-form components
// (tables, lists, tabs) keep their own explicit density.
const inputDefaults = { density: 'comfortable' } as const
const hintedInputDefaults = { ...inputDefaults, persistentHint: true } as const

// https://vuetifyjs.com/en/introduction/why-vuetify/#feature-guides
export default createVuetify({
  defaults: {
    VTextField: hintedInputDefaults,
    VTextarea: hintedInputDefaults,
    VSelect: hintedInputDefaults,
    VAutocomplete: hintedInputDefaults,
    VCombobox: hintedInputDefaults,
    VFileInput: hintedInputDefaults,
    VCheckbox: inputDefaults,
    VSwitch: inputDefaults,
    VRadioGroup: inputDefaults,
    VSlider: inputDefaults,
  },
  theme:{
    // Vuetify 4 changed the default theme to 'system' (follows the OS light/dark preference).
    // Pin to 'light' to preserve the previous default; remove this line to opt in to system theming.
    defaultTheme: 'light',
    variations: {
      colors: ['primary', 'error', 'success', 'warning', 'orange', 'red', 'green', 'grey'],
      lighten: 4,
      darken: 4,
    }
  },
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: {
      mdi,
    },
  },
})
