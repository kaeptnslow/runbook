import { LinkedText } from "@/components/linked-text"
import type { CaseView } from "@/lib/cases.rules"

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-0.5">
      <h4 className="text-xs text-muted-foreground">{label}</h4>
      {children}
    </section>
  )
}

/**
 * Preparation, numbered steps with their expected result, criterion, test account and ID.
 * Empty entries are left out (AC-8); texts keep line breaks and link http(s) addresses (AC-9).
 */
export function CaseDetails({ item }: { item: CaseView }) {
  return (
    <div className="flex flex-col gap-3 border-t border-border px-3 py-3">
      {item.preparation && (
        <Item label="Preparation">
          <LinkedText text={item.preparation} />
        </Item>
      )}
      {item.steps.length > 0 && (
        <Item label="Steps">
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            {item.steps.map((step, i) => (
              <li key={i} className="min-w-0 pl-1">
                {step.action && <LinkedText text={step.action} />}
                {step.expected && (
                  <div className="mt-0.5 flex min-w-0 flex-col text-muted-foreground">
                    <span className="text-xs">Expected result</span>
                    <LinkedText text={step.expected} className="text-foreground" />
                  </div>
                )}
              </li>
            ))}
          </ol>
        </Item>
      )}
      {item.criterion && (
        <Item label="Criterion">
          <LinkedText text={item.criterion} />
        </Item>
      )}
      {item.testAccount && (
        <Item label="Test account">
          <LinkedText text={item.testAccount} />
        </Item>
      )}
      <Item label="ID">
        <span className="font-mono text-xs [overflow-wrap:anywhere]">{item.key}</span>
      </Item>
    </div>
  )
}
