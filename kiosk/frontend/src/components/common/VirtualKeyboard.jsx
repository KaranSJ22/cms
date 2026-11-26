import React, { useState } from "react";

/**
 * Reusable 5-Row Touch Virtual Keyboard tailored for 7-inch Landscape Displays
 * - Preserves input focus with onMouseDown preventDefault
 * - Supports Shift/Caps toggle, 123/Symbols mode, Space, Backspace, Clear, and Enter
 */
export default function VirtualKeyboard({
  onChar,
  onBackspace,
  onSpace,
  onClear,
  onSubmit,
  submitLabel = "Enter",
  submitDisabled = false,
  loading = false,
  defaultUppercase = false,
  showClear = true,
  className = "",
}) {
  const [isShift, setIsShift] = useState(defaultUppercase);
  const [isSymbols, setIsSymbols] = useState(false);

  const handleKeyClick = (key) => {
    if (!onChar) return;
    let outputChar = key;
    if (/[a-zA-Z]/.test(key)) {
      outputChar = isShift ? key.toUpperCase() : key.toLowerCase();
    }
    onChar(outputChar);
  };

  const handleSpace = () => {
    if (onSpace) {
      onSpace();
    } else if (onChar) {
      onChar(" ");
    }
  };

  const row1 = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
  const row2 = isSymbols
    ? ["!", "#", "$", "%", "&", "*", "(", ")", "-", "="]
    : ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"];
  const row3 = isSymbols
    ? ["+", "[", "]", "{", "}", ":", ";", "\"", "/", "\\"]
    : ["a", "s", "d", "f", "g", "h", "j", "k", "l"];
  const row4Letters = isSymbols
    ? ["<", ">", "?", ",", "~", "`", "^"]
    : ["z", "x", "c", "v", "b", "n", "m"];

  return (
    <div className={`w-full h-full flex flex-col justify-between select-none ${className}`}>
      {/* Row 1: Numbers (1 2 3 4 5 6 7 8 9 0) */}
      <div className="flex gap-1 sm:gap-1.5 h-[18%]">
        {row1.map((key) => (
          <button
            key={key}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleKeyClick(key)}
            className="flex-1 bg-[#132247] hover:bg-[#1a3064] active:bg-cyan-500 active:text-black border border-blue-900/60 rounded-xl text-white font-mono font-bold text-xs sm:text-sm transition-all active:scale-95 flex items-center justify-center shadow-sm cursor-pointer"
          >
            {key}
          </button>
        ))}
      </div>

      {/* Row 2: Q W E R T Y U I O P */}
      <div className="flex gap-1 sm:gap-1.5 h-[18%]">
        {row2.map((key) => {
          const display = isShift ? key.toUpperCase() : key.toLowerCase();
          return (
            <button
              key={key}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleKeyClick(key)}
              className="flex-1 bg-[#132247] hover:bg-[#1a3064] active:bg-cyan-500 active:text-black border border-blue-900/60 rounded-xl text-white font-mono font-bold text-xs sm:text-sm transition-all active:scale-95 flex items-center justify-center shadow-sm cursor-pointer"
            >
              {display}
            </button>
          );
        })}
      </div>

      {/* Row 3: A S D F G H J K L (Centered) */}
      <div className="flex justify-center gap-1 sm:gap-1.5 h-[18%] px-2 sm:px-3">
        {row3.map((key) => {
          const display = isShift ? key.toUpperCase() : key.toLowerCase();
          return (
            <button
              key={key}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleKeyClick(key)}
              className="flex-1 bg-[#132247] hover:bg-[#1a3064] active:bg-cyan-500 active:text-black border border-blue-900/60 rounded-xl text-white font-mono font-bold text-xs sm:text-sm transition-all active:scale-95 flex items-center justify-center shadow-sm cursor-pointer"
            >
              {display}
            </button>
          );
        })}
      </div>

      {/* Row 4: Shift (⇧) + Z X C V B N M + Backspace (⌫) */}
      <div className="flex gap-1 sm:gap-1.5 h-[18%]">
        {/* Shift Key */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setIsShift(!isShift)}
          className={`w-[13%] rounded-xl text-xs sm:text-sm font-bold transition-all active:scale-95 flex items-center justify-center cursor-pointer border ${
            isShift
              ? "bg-cyan-500 border-cyan-300 text-black shadow-[0_0_10px_rgba(6,182,212,0.4)]"
              : "bg-[#132247] hover:bg-[#1a3064] border-blue-900/60 text-white"
          }`}
          title="Toggle Caps / Shift"
        >
          ⇧
        </button>

        {row4Letters.map((key) => {
          const display = isShift ? key.toUpperCase() : key.toLowerCase();
          return (
            <button
              key={key}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleKeyClick(key)}
              className="flex-1 bg-[#132247] hover:bg-[#1a3064] active:bg-cyan-500 active:text-black border border-blue-900/60 rounded-xl text-white font-mono font-bold text-xs sm:text-sm transition-all active:scale-95 flex items-center justify-center shadow-sm cursor-pointer"
            >
              {display}
            </button>
          );
        })}

        {/* Backspace Key */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onBackspace}
          className="w-[13%] bg-[#132247] hover:bg-[#1a3064] active:bg-rose-600 active:text-white border border-blue-900/60 rounded-xl text-amber-300 font-bold text-sm sm:text-base transition-all active:scale-95 flex items-center justify-center cursor-pointer shadow-sm"
          title="Backspace"
        >
          ⌫
        </button>
      </div>

      {/* Row 5: 123 + @ + Space + . / Clr + Enter */}
      <div className="flex gap-1 sm:gap-1.5 h-[18%]">
        {/* Symbols toggle (123 / ABC) */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setIsSymbols(!isSymbols)}
          className={`w-[13%] rounded-xl text-xs font-bold transition-all active:scale-95 flex items-center justify-center cursor-pointer border ${
            isSymbols
              ? "bg-cyan-500 border-cyan-300 text-black"
              : "bg-[#132247] hover:bg-[#1a3064] border-blue-900/60 text-cyan-300"
          }`}
        >
          {isSymbols ? "ABC" : "123"}
        </button>

        {/* @ Key */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => handleKeyClick("@")}
          className="w-[9%] bg-[#132247] hover:bg-[#1a3064] active:bg-cyan-500 active:text-black border border-blue-900/60 rounded-xl text-white font-mono font-bold text-xs sm:text-sm transition-all active:scale-95 flex items-center justify-center cursor-pointer shadow-sm"
        >
          @
        </button>

        {/* Space Bar */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleSpace}
          className="flex-1 bg-[#132247] hover:bg-[#1a3064] active:bg-cyan-500 active:text-black border border-blue-900/60 rounded-xl text-slate-300 font-bold text-xs tracking-wider transition-all active:scale-95 flex items-center justify-center cursor-pointer shadow-sm"
        >
          Space
        </button>

        {/* Clear or Period Key */}
        {showClear && onClear ? (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClear}
            className="w-[11%] bg-[#132247] hover:bg-[#1a3064] active:bg-rose-500 active:text-white border border-blue-900/60 rounded-xl text-slate-400 hover:text-white font-mono font-bold text-xs transition-all active:scale-95 flex items-center justify-center cursor-pointer shadow-sm"
            title="Clear all text"
          >
            Clr
          </button>
        ) : (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleKeyClick(".")}
            className="w-[9%] bg-[#132247] hover:bg-[#1a3064] active:bg-cyan-500 active:text-black border border-blue-900/60 rounded-xl text-white font-mono font-bold text-xs sm:text-sm transition-all active:scale-95 flex items-center justify-center cursor-pointer shadow-sm"
          >
            .
          </button>
        )}

        {/* Enter / Submit Key */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onSubmit}
          disabled={submitDisabled}
          className="w-[18%] bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 active:scale-95 border border-cyan-400/60 rounded-xl text-white font-bold text-xs font-grotesk tracking-wide transition-all flex items-center justify-center cursor-pointer shadow-[0_0_12px_rgba(6,182,212,0.3)] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            submitLabel
          )}
        </button>
      </div>
    </div>
  );
}
