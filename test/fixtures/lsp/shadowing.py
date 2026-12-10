"""The fixture where the text and the compiler disagree.

The name ``value`` is bound twice: once at the module level and once inside
``shadow()``.  A text search for the word finds both; the compiler binds the
use inside ``shadow()`` to the local one.  The suite asks the provider for the
definition of that use and expects the local line, not the module one.
"""

import helper
import os

value = 1


def shadow():
    """A function whose local name shadows the module's name."""
    value = 2
    return value


def reads_the_module_name():
    """A function that reads the module's name, not a local one."""
    return value


def uses_a_builtin(names):
    """A function that reads a builtin the compiler knows but the file never binds."""
    return len(names)


class Shape:
    """A class, so the implementation of a class can be asked for."""

    def area(self):
        """A method of the class."""
        return 0


def calls_the_method(shape: Shape):
    """A use of a method, whose definition is in the class body."""
    return shape.area()


def calls_an_untyped_method(value):
    """A use of a method on a value the compiler cannot type."""
    return value.area()
