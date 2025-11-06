import { configure, defineRule } from 'vee-validate'
import { email, min, required } from '@vee-validate/rules'

export default defineNuxtPlugin(() => {
  defineRule('required', required)
  defineRule('email', email)
  defineRule('min', min)
  

  configure({
    generateMessage: (ctx) => {
      const messages = {
        required: `Field is required.`,
        min: `The field ${ctx.field} is too short. Should be minimum ${ctx.rule.params} characters`,
        email: `The field ${ctx.field} must be a valid email.`,
      }

      const message = messages[ctx.rule.name]
        ? messages[ctx.rule.name]
        : `The field ${ctx.field} is invalid.`

      return message
    },

    validateOnInput: true,
  })
})