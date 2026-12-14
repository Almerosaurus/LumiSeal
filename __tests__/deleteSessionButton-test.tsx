import { fireEvent, render } from '@testing-library/react-native';
import { Alert, Pressable } from 'react-native';
import { DeleteSessionButton } from '@/components/ui/DeleteSessionButton';
import { useLearningStore } from '@/store/useLearningStore';

const originalDeleteSession = useLearningStore.getState().deleteSession;

describe('DeleteSessionButton', () => {
  const mockDeleteSession = jest.fn();
  const mockParentPress = jest.fn();
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    mockDeleteSession.mockReset();
    mockDeleteSession.mockResolvedValue(true);
    mockParentPress.mockClear();
    useLearningStore.setState({
      deleteSession: mockDeleteSession,
      deletingSessionIds: [],
    });
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  afterAll(() => {
    useLearningStore.setState({ deleteSession: originalDeleteSession });
  });

  function renderButton() {
    return render(
      <Pressable onPress={mockParentPress}>
        <DeleteSessionButton sessionId="session-1" topic="Fotosintesis" />
      </Pressable>
    );
  }

  test('asks for confirmation without opening the parent card', async () => {
    const screen = await renderButton();

    fireEvent.press(screen.getByLabelText('Hapus sesi Fotosintesis'));

    expect(mockParentPress).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith(
      'Hapus sesi secara permanen?',
      expect.stringContaining('tidak dapat dibatalkan'),
      expect.arrayContaining([
        expect.objectContaining({ text: 'Batal' }),
        expect.objectContaining({ text: 'Hapus Permanen', style: 'destructive' }),
      ])
    );
    expect(mockDeleteSession).not.toHaveBeenCalled();
  });

  test('does nothing on cancel and deletes only after destructive confirmation', async () => {
    const screen = await renderButton();
    fireEvent.press(screen.getByLabelText('Hapus sesi Fotosintesis'));
    const buttons = alertSpy.mock.calls[0][2];

    buttons?.[0].onPress?.();
    expect(mockDeleteSession).not.toHaveBeenCalled();

    buttons?.[1].onPress?.();
    expect(mockDeleteSession).toHaveBeenCalledWith('session-1');
  });

  test('shows a disabled busy state while deletion is in progress', async () => {
    useLearningStore.setState({ deletingSessionIds: ['session-1'] });
    const screen = await renderButton();
    const button = screen.getByLabelText('Hapus sesi Fotosintesis');

    expect(button.props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true,
    });
    fireEvent.press(button);
    expect(alertSpy).not.toHaveBeenCalled();
  });
});
