package probefixture

import "fmt"

// Counter counts.
type Counter struct {
	total int
}

// Add adds.
func (c *Counter) Add(n int) int {
	total := n
	total = total + 1
	return c.total + total
}

// Describe names the counter.
func Describe(c *Counter) string {
	return fmt.Sprintf("counter %d", c.total)
}

// Base carries a field that Widget promotes.
type Base struct {
	Name string
}

// Widget embeds Base, so Name is promoted into Widget.
type Widget struct {
	Base
	ID int
}

// DescribeWidget reads the promoted member.
func DescribeWidget(w Widget) string {
	return w.Name
}

// Speaker is the interface a Dog implements.
type Speaker interface {
	Speak() string
}

// Dog implements Speaker.
type Dog struct {
	Base
}

// Speak implements Speaker.Speak.
func (d Dog) Speak() string {
	return "woof"
}
