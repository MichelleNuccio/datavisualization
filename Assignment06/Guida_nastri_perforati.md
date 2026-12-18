# 8-Track Punched Tape

## A guide to reading the visualization

Punched tape is a strip of paper that stores data through the presence or absence of holes. Tape readers detected these holes and converted them into signals to enter data and instructions into computers and other automated systems.

This visualization follows the same principle: text becomes a sequence of punched and unpunched positions. To reconstruct the message, you need to know the reading direction, the bit order, and the character encoding.

## Tape elements

- **Tape:** the physical strip holding the sequence of data.
- **Track:** one of eight data positions across the width of the tape. Following a track along the tape always follows the same bit position.
- **Transverse row:** a group of eight positions, one per track. Under this guide’s convention, each row corresponds to one byte and represents one ASCII character.
- **Data hole:** represents a bit with a value of `1`.
- **Unpunched position:** represents a bit with a value of `0`.
- **Feed and synchronization holes:** small, regularly spaced holes used by the reading mechanism. They are separate from the eight data bits and must not be decoded as part of the character.

**Eight tracks means eight binary positions per row, not eight characters.**

## Reading convention for the visualization

This guide defines a convention for the project. Historical tapes could use different layouts and encodings.

1. Position the tape vertically and read characters **from top to bottom**.
2. Each row contains **eight data positions**, read **from left to right**.
3. The most significant bit is on the left; the least significant bit is on the right.
4. A filled circle `●` represents a hole, or `1`. A dot `·` represents unpunched paper, or `0`.
5. Ignore any small feed holes when reading the data.

The diagrams below show only the eight data positions. Dots make the unpunched positions visible; on physical tape, these would simply be intact paper.

```text
Position:       1   2   3   4   5   6   7   8
Bit weight:   128  64  32  16   8   4   2   1

Letter A:       ·   ●   ·   ·   ·   ·   ·   ●
Binary:         0   1   0   0   0   0   0   1
```

To decode `01000001`, add the weights of the positions containing `1`: **64 + 1 = 65**. In ASCII, the value 65 represents the letter **A**.

## Character encoding: ASCII in eight positions

Binary represents numbers. A **character encoding** defines which number represents each character.

This visualization uses **ASCII**, written as eight binary digits. ASCII is a **7-bit** code; a leading `0` is added here to fill the eight positions. This representation is documented in [RFC 20 — ASCII format for Network Interchange](https://www.rfc-editor.org/rfc/rfc20.html).

Historical tapes could use other encodings, and one track could hold a parity bit for error detection. This guide does not use a parity bit: the first position is always `0` for the ASCII characters listed here.

Uppercase and lowercase letters have different codes. Accented letters such as `à`, `è`, and `ù` are outside basic ASCII. Including them requires choosing another encoding and updating the legend.

## Alphabet in binary

The table includes all 26 letters of the Latin alphabet in uppercase and lowercase.

| Uppercase | Decimal ASCII | 8-digit binary | Lowercase | Decimal ASCII | 8-digit binary |
|:---:|---:|:---:|:---:|---:|:---:|
| A | 65 | `01000001` | a | 97 | `01100001` |
| B | 66 | `01000010` | b | 98 | `01100010` |
| C | 67 | `01000011` | c | 99 | `01100011` |
| D | 68 | `01000100` | d | 100 | `01100100` |
| E | 69 | `01000101` | e | 101 | `01100101` |
| F | 70 | `01000110` | f | 102 | `01100110` |
| G | 71 | `01000111` | g | 103 | `01100111` |
| H | 72 | `01001000` | h | 104 | `01101000` |
| I | 73 | `01001001` | i | 105 | `01101001` |
| J | 74 | `01001010` | j | 106 | `01101010` |
| K | 75 | `01001011` | k | 107 | `01101011` |
| L | 76 | `01001100` | l | 108 | `01101100` |
| M | 77 | `01001101` | m | 109 | `01101101` |
| N | 78 | `01001110` | n | 110 | `01101110` |
| O | 79 | `01001111` | o | 111 | `01101111` |
| P | 80 | `01010000` | p | 112 | `01110000` |
| Q | 81 | `01010001` | q | 113 | `01110001` |
| R | 82 | `01010010` | r | 114 | `01110010` |
| S | 83 | `01010011` | s | 115 | `01110011` |
| T | 84 | `01010100` | t | 116 | `01110100` |
| U | 85 | `01010101` | u | 117 | `01110101` |
| V | 86 | `01010110` | v | 118 | `01110110` |
| W | 87 | `01010111` | w | 119 | `01110111` |
| X | 88 | `01011000` | x | 120 | `01111000` |
| Y | 89 | `01011001` | y | 121 | `01111001` |
| Z | 90 | `01011010` | z | 122 | `01111010` |

## Spaces, numbers, and punctuation

A space is also a character: it occupies one row of tape and has its own code. It is not represented by a row of zeros.

| Character | Decimal ASCII | 8-digit binary |
|:---:|---:|:---:|
| Space | 32 | `00100000` |
| 0 | 48 | `00110000` |
| 1 | 49 | `00110001` |
| 2 | 50 | `00110010` |
| 3 | 51 | `00110011` |
| 4 | 52 | `00110100` |
| 5 | 53 | `00110101` |
| 6 | 54 | `00110110` |
| 7 | 55 | `00110111` |
| 8 | 56 | `00111000` |
| 9 | 57 | `00111001` |
| . | 46 | `00101110` |
| , | 44 | `00101100` |
| ! | 33 | `00100001` |
| ? | 63 | `00111111` |
| - | 45 | `00101101` |
| : | 58 | `00111010` |

## Complete example: CIAO

Each row represents one character. Read the sequence from top to bottom. The example spells the Italian greeting “CIAO.”

```text
Character   Binary      Data positions
C           01000011    · ● · · · · ● ●
I           01001001    · ● · · ● · · ●
A           01000001    · ● · · · · · ●
O           01001111    · ● · · ● ● ● ●
             ↓                  ↓
          Character order along the tape
```

The complete sequence is `01000011 01001001 01000001 01001111`. The spaces between groups separate the bytes for readability; they do not represent spaces in the message.

## Short legend for the visualization

> Each row of tape represents one ASCII character in eight bit positions. Read the tape from top to bottom and the bits in each row from left to right. A hole means 1; an unpunched position means 0. Small feed holes are not part of the character code. For example, 01000001 represents the letter A.
