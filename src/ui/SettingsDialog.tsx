import { useId, useRef } from 'react'
import { type Language, LANGUAGES } from '../i18n/messages.ts'
import type { Settings } from '../settings/settings.ts'
import { useMessages, useSettings } from './useSettings.ts'

const LANGUAGE_NAMES: Record<Language, string> = { tr: 'Türkçe', en: 'English' }

/** The button that opens the settings, and the settings. */
export function SettingsDialog() {
  const text = useMessages().settings
  const language = useSettings(({ settings }) => settings.language)
  const change = useSettings((state) => state.change)
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()

  return (
    <>
      <button
        type="button"
        className="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {text.title}
      </button>
      <dialog ref={dialog} className="settings" aria-labelledby={title} closedby="any">
        <h2 id={title}>{text.title}</h2>
        <div className="setting" role="group" aria-label={text.language}>
          <span aria-hidden="true">{text.language}</span>
          <span className="languages">
            {LANGUAGES.map((item) => (
              <button
                key={item}
                type="button"
                lang={item}
                className="button"
                aria-pressed={item === language}
                onClick={() => {
                  change({ language: item })
                }}
              >
                {LANGUAGE_NAMES[item]}
              </button>
            ))}
          </span>
        </div>
        <Switch name="revealsWrong" label={text.revealsWrong} detail={text.revealsWrongDetail} />
        <Switch name="calmScene" label={text.calmScene} detail={text.calmSceneDetail} />
        <Switch name="sound" label={text.sound} detail={text.soundDetail} />
        {/* iPhones cannot vibrate from a web page. */}
        {'vibrate' in navigator && (
          <Switch name="vibration" label={text.vibration} detail={text.vibrationDetail} />
        )}
        <Switch name="shortcuts" label={text.shortcuts} detail={text.shortcutsDetail} />
        <button
          type="button"
          className="button button-primary"
          onClick={() => dialog.current?.close()}
        >
          {text.close}
        </button>
      </dialog>
    </>
  )
}

interface SwitchProps {
  name: Exclude<keyof Settings, 'language'>
  label: string
  detail: string
}

function Switch({ name, label, detail }: SwitchProps) {
  const checked = useSettings(({ settings }) => settings[name])
  const change = useSettings((state) => state.change)
  const id = useId()

  return (
    <div className="setting" data-setting={name}>
      <label htmlFor={id}>
        {label}
        <small id={`${id}-detail`}>{detail}</small>
      </label>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        aria-describedby={`${id}-detail`}
        onChange={(event) => {
          change({ [name]: event.target.checked })
        }}
      />
    </div>
  )
}
