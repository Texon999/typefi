"use client";

import { useRef } from "react";
import type { ChangeEvent, KeyboardEvent, ClipboardEvent, RefObject } from "react";
import { Caret } from "@/components/typing/Caret";
import { sameCharacter } from "@/lib/utils";

interface TypingAreaProps {
  text: string;
  typed: string;
  completed: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onInput: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
}

export function TypingArea({ text, typed, completed, inputRef, onInput, onKeyDown, onPaste }: TypingAreaProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const charactersRef = useRef<Array<HTMLSpanElement | null>>([]);
  const characters = Array.from(text);
  const typedCharacters = Array.from(typed);
  const words = text.split(/(?<=\s)/u);
  let characterIndex = 0;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => onInput(event.currentTarget.value);

  return (
    <div className="typing-area" ref={containerRef} onClick={() => inputRef.current?.focus({ preventScroll: true })}>
      <input
        ref={inputRef}
        className="typing-area__input"
        value={typed}
        onChange={handleChange}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        aria-label="Escribe la frase mostrada"
        aria-describedby="typing-instructions"
      />
      <div className={`typing-area__text${completed ? " typing-area__text--completed" : ""}`} aria-hidden="true">
        {words.map((word, wordIndex) => (
          <span className="typing-word" key={`${wordIndex}-${word}`}>
            {Array.from(word).map((character) => {
              const index = characterIndex++;
              const typedCharacter = typedCharacters[index];
              const state =
                typedCharacter === undefined
                  ? index === typedCharacters.length
                    ? "current"
                    : "pending"
                  : sameCharacter(typedCharacter, characters[index])
                    ? "correct"
                    : "incorrect";

              return (
                <span
                  className={`typing-character typing-character--${state}`}
                  key={`${index}-${character}`}
                  style={completed ? { animationDelay: `${index * 15}ms` } : undefined}
                  ref={(node) => { charactersRef.current[index] = node; }}
                >
                  {character}
                </span>
              );
            })}
          </span>
        ))}
      </div>
      <Caret containerRef={containerRef} charactersRef={charactersRef} position={typedCharacters.length} text={text} />
    </div>
  );
}
