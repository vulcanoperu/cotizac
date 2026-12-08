import { IdCard } from 'lucide-react'
import { useState, type ChangeEvent, type FocusEvent } from 'react'
import { DOCUMENT_LENGTH, documentNumberError, type DocumentType } from '@/lib/validation/peru'
import { TextField, type TextFieldProps } from './Field'

interface DocumentNumberFieldProps extends Omit<TextFieldProps, 'type' | 'value'> {
  /** DNI (8 números) o RUC (11 números) */
  docType: DocumentType
  /** Valor actual (para contar los números mientras se escribe) */
  value: string
}

/**
 * Campo de DNI o RUC: solo admite números (también al pegar con espacios o guiones),
 * no deja pasar del largo exacto, cuenta los números mientras se escribe y avisa
 * al salir del campo si el número está incompleto o no es válido.
 */
export function DocumentNumberField({ docType, value, hint, error, onChange, onBlur, onFocus, placeholder, leading, ...rest }: DocumentNumberFieldProps) {
  const length = DOCUMENT_LENGTH[docType]
  const [left, setLeft] = useState(false)
  // Al cambiar entre DNI y RUC el campo empieza de nuevo (sin aviso hasta volver a salir de él).
  const [prevType, setPrevType] = useState(docType)
  if (prevType !== docType) {
    setPrevType(docType)
    setLeft(false)
  }

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, length)
    if (digits !== e.target.value) e.target.value = digits
    onChange?.(e)
  }
  const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
    setLeft(true)
    return onBlur?.(e)
  }
  const handleFocus = (e: FocusEvent<HTMLInputElement>) => {
    setLeft(false)
    onFocus?.(e)
  }

  // Al salir del campo, un número incompleto o inválido se señala enseguida (no recién al guardar).
  const ownError = left ? documentNumberError(docType, value) : undefined
  const progress = value && value.length < length ? `${value.length} de ${length} números` : undefined

  return (
    <TextField
      {...rest}
      inputMode="numeric"
      autoComplete="off"
      maxLength={length}
      placeholder={placeholder ?? `${length} números`}
      leading={leading ?? <IdCard className="size-5" aria-hidden="true" />}
      error={error ?? ownError}
      hint={progress ?? hint}
      onChange={handleChange}
      onBlur={handleBlur}
      onFocus={handleFocus}
    />
  )
}
