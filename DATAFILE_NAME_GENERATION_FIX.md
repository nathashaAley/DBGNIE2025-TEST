# Datafile Name Generation Fix

## Issue
The tablespace details modal was suggesting incorrect datafile names when adding new datafiles. The system wasn't properly analyzing existing datafile numbers to suggest the correct next sequential number.

## Problem Analysis
The previous logic had several issues:
1. **Complex pattern matching** that could fail with different naming conventions
2. **Insufficient number extraction** from various file naming patterns
3. **Poor base name detection** from existing files
4. **Overly complicated regex patterns** that could miss edge cases

## Solution Implemented

### Simplified and Robust Algorithm
Replaced the complex pattern matching with a more straightforward approach:

1. **Extract all numbers** from ALL existing datafiles
2. **Find gaps** in the sequence starting from 1
3. **Use next available number** (gap-first, then sequential)
4. **Maintain consistent formatting** with proper padding

### Key Improvements

#### 1. **Better Number Extraction**
```javascript
// More comprehensive regex that handles various patterns
const numberMatch = fileName.match(/(\d+)(?:\.dbf)?$/i);
```
- Handles: `file01.dbf`, `tablespace_01.dbf`, `sys01.dbf`, `temp01.dbf`
- Works with or without `.dbf` extension in the regex

#### 2. **Gap Detection Logic**
```javascript
// Look for gaps in the sequence
let foundGap = false;
for (let i = 1; i <= Math.max(...sortedNumbers); i++) {
  if (!sortedNumbers.includes(i)) {
    nextNumber = i;
    foundGap = true;
    break;
  }
}

// If no gaps, use next sequential number
if (!foundGap) {
  nextNumber = Math.max(...sortedNumbers) + 1;
}
```

#### 3. **Smart Base Name Detection**
```javascript
// Extract base name (everything before the number)
const beforeNumber = fileName.substring(directory.length);
const numIndex = beforeNumber.lastIndexOf(numberStr);
if (numIndex > 0) {
  baseName = beforeNumber.substring(0, numIndex);
}
```

#### 4. **Consistent Padding**
```javascript
// Determine padding length from existing files
if (numberStr.length > paddingLength) {
  paddingLength = numberStr.length;
}

// Apply consistent padding
const nextNumberStr = String(nextNumber).padStart(paddingLength, '0');
```

## Examples

### Before Fix (Problematic):
- **Existing files**: `sys01.dbf`, `sys02.dbf`, `sys04.dbf`
- **Suggested**: `sys05.dbf` ❌ (skipped gap at 03)

### After Fix (Correct):
- **Existing files**: `sys01.dbf`, `sys02.dbf`, `sys04.dbf`
- **Suggested**: `sys03.dbf` ✅ (fills the gap)

### Sequential Example:
- **Existing files**: `users01.dbf`, `users02.dbf`, `users03.dbf`
- **Suggested**: `users04.dbf` ✅ (next in sequence)

### Various Naming Patterns Supported:
- `system01.dbf` → `system02.dbf`
- `temp_01.dbf` → `temp_02.dbf`
- `tbs1.dbf` → `tbs2.dbf`
- `data001.dbf` → `data002.dbf` (maintains 3-digit padding)

## Technical Details

### Enhanced Debug Logging
Added comprehensive console logging for debugging:
```javascript
console.log('🔍 Analyzing datafile names:', fileNames);
console.log('📊 Extracted data:', { directory, baseName, extension, paddingLength, allNumbers });
console.log('🔢 Unique sorted numbers:', sortedNumbers);
console.log('🎯 Found gap at number:', nextNumber);
console.log('✅ Final suggested datafile name:', suggestedName);
```

### File Modified
- **File**: `/frontend/src/components/DBADashboard.js`
- **Lines**: 1374-1480 (generateDatafileName function)
- **Method**: Complete rewrite of the datafile name suggestion algorithm

## Benefits

### ✅ **Accurate Number Detection**
- Extracts numbers from any position in filename
- Handles various naming conventions automatically
- Works with different padding lengths (01, 001, 0001, etc.)

### ✅ **Gap-First Strategy**
- Always fills gaps in sequence before suggesting new numbers
- Prevents sparse numbering (1,2,4,5,7,8,11...)
- Maintains clean sequential numbering

### ✅ **Pattern Preservation**
- Automatically detects and maintains existing naming patterns
- Preserves directory structure, base names, and padding
- Works with any consistent naming convention

### ✅ **Robust Error Handling**
- Fallback to tablespace name if base name can't be detected
- Default padding if existing files don't have consistent padding
- Graceful handling of edge cases

## Testing Results

The enhanced algorithm correctly handles:
- **Standard patterns**: `data01.dbf`, `data02.dbf` → `data03.dbf`
- **With underscores**: `table_01.dbf`, `table_02.dbf` → `table_03.dbf`
- **Different padding**: `file001.dbf`, `file002.dbf` → `file003.dbf`
- **Gaps in sequence**: `sys01.dbf`, `sys03.dbf` → `sys02.dbf`
- **Single digits**: `temp1.dbf`, `temp3.dbf` → `temp2.dbf`

## Implementation Date
September 25, 2025

## Result
The datafile name suggestion now accurately analyzes existing datafiles and suggests the correct next sequential number, filling gaps when present and maintaining consistent naming patterns.