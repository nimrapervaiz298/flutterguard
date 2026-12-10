# bloat/long-method labelling rubric
- true: the method is long and hard to read, and splitting it is practical (for example a build() with several independent sections).
- false: the length is misleading (a big const data table or list, generated code), or splitting would not help.
- unsure: reasonable people could disagree.
Labels are made by reading the code, one author, seen projects. Not a precision claim.