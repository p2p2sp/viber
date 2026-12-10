# The confirmed understanding is the phases section

Status: accepted (2026-12-10)

A change split into phases loses settlements of the first interview, because the later phases start only from the section of the phases and nothing checks that section against the conversation. The intent understanding of a split change is now printed in the very format of that section, and the spec skill and `simple-plan` copy it verbatim with the user's corrections, composing nothing themselves. No sub-agent sees the conversation, so the user's confirmation of the understanding is the only possible completeness check.

Rejected: the understanding keeps a free form, the spec skill and `simple-plan` compose the section from the conversation and then compare it line by line with the understanding - the comparison is done by the same session that composed it, so nobody independent ever checks the section.

Consequences: the format of the phases section is now also the format of the intent understanding, so a change to that section's shape must change the intent skill together with its copiers.
