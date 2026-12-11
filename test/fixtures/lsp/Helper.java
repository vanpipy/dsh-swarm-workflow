/**
 * The superclass the fixture inherits from.
 *
 * <p>Everything the subclass uses without declaring it lives here, so a
 * navigation answer has to cross a file boundary to find it.
 */
public class Helper {

    /** A method the subclass calls without declaring it. */
    public void inherited() {
        total = total + 1;
    }

    /** A field the subclass reads without declaring it. */
    protected int total = 0;

    /** A contract the subclass implements, so an implementation can be asked for. */
    public interface Greeter {

        /** A method with no body, so it has an implementation elsewhere. */
        int describe();
    }
}
