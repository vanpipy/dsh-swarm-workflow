import static java.lang.Math.PI;

/**
 * The fixture for the Java semantics provider.
 *
 * <p>Every name here is chosen so that a text search and the compiler
 * disagree: {@code counter} is both a field and a local, {@code helper} is
 * overloaded, {@code inherited} and {@code total} live in the superclass, and
 * {@code PI} arrives through a static import. A grep finds every occurrence
 * of every one of them; the compiler says which ones are the same symbol.
 */
public class Shadowing extends Helper implements Helper.Greeter {

    private int counter = 7;

    public int shadowed() {
        int counter = 3;
        counter = counter + 1;
        return counter;
    }

    public int overloads() {
        int a = helper(1);
        String b = helper("x");
        return a + b.length();
    }

    public int helper(int value) {
        return value;
    }

    public String helper(String label) {
        return label;
    }

    public int fieldUses() {
        return counter;
    }

    public double area() {
        return PI * total;
    }

    public int inheritedCall() {
        inherited();
        return total;
    }

    @Override
    public int describe() {
        return counter;
    }
}
