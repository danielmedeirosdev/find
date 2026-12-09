import { describe, expect, it } from 'vitest'
import { pendingTotal } from '../management'

describe('pendingTotal', () => {
  it('soma só o que falta receber, em centavos', () => {
    expect(pendingTotal([{ balance: 70.1 }, { balance: 0.2 }, { balance: 145 }])).toBe(215.3)
  })
  it('não deixa saldo negativo virar desconto', () => {
    expect(pendingTotal([{ balance: -10 }, { balance: 50 }])).toBe(50)
  })
  it('zero quando não há pendências', () => {
    expect(pendingTotal([])).toBe(0)
  })
})
